import {
  bestSale,
  distanceKm,
  estimateHarvestKg,
  farmerQuerySchema,
  holdingScale,
  matchAdvice,
  matchIndianState,
  placePoint,
  saveCropSchema,
  summarizeFarmers,
  type AdviceCard,
  type FarmScale,
  type FarmerStatInput,
  type SaleCandidate,
  type SaleRole,
} from "@farmer/shared";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { requireRoles, requireUser } from "../lib/guards.js";
import { parseBody, queryRecord } from "../lib/http.js";

function num(value: { toString(): string } | number): number {
  return Number(value);
}

type CropRow = {
  id: string;
  productId: string;
  areaHectare: { toString(): string } | number;
  estimatedKg: { toString(): string } | number;
  product: { nameEn: string; nameHi: string; category: string; slug: string; defaultUnit: string };
};

function presentCrop(row: CropRow) {
  return {
    id: row.id,
    productId: row.productId,
    nameEn: row.product.nameEn,
    nameHi: row.product.nameHi,
    category: row.product.category,
    slug: row.product.slug,
    unit: row.product.defaultUnit,
    areaHectare: num(row.areaHectare),
    estimatedKg: num(row.estimatedKg),
  };
}

function presentFarmer(user: { id: string; name: string; district: string; state: string; crops: CropRow[] }) {
  const crops = user.crops.map(presentCrop);
  const areaHectare = Math.round(crops.reduce((sum, crop) => sum + crop.areaHectare, 0) * 100) / 100;
  const scale: FarmScale | null = areaHectare > 0 ? holdingScale(areaHectare) : null;
  return { id: user.id, name: user.name, district: user.district, state: user.state, areaHectare, scale, crops };
}

export async function farmerRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/me/crops", { preHandler: requireRoles(ctx, "farmer") }, async (req) => {
    const rows = await ctx.prisma.farmerCrop.findMany({
      where: { farmerId: req.user.sub },
      include: { product: true },
      orderBy: { updatedAt: "desc" },
    });
    const crops = rows.map(presentCrop);
    const areaHectare = Math.round(crops.reduce((sum, crop) => sum + crop.areaHectare, 0) * 100) / 100;
    return { crops, areaHectare, scale: areaHectare > 0 ? holdingScale(areaHectare) : null };
  });

  app.post("/me/crops", { preHandler: requireRoles(ctx, "farmer") }, async (req, reply) => {
    const body = parseBody(saveCropSchema, req.body, reply);
    if (!body) return;
    const product = await ctx.prisma.product.findUnique({ where: { id: body.productId } });
    if (!product) return reply.code(404).send({ error: "Crop not found" });
    const areaHectare = body.areaHectare ?? 0;
    const estimatedKg = body.reportedKg ?? estimateHarvestKg(product.slug, product.category, areaHectare);
    const saved = await ctx.prisma.farmerCrop.upsert({
      where: { farmerId_productId: { farmerId: req.user.sub, productId: product.id } },
      create: {
        farmerId: req.user.sub,
        productId: product.id,
        areaHectare,
        estimatedKg,
      },
      update: { areaHectare, estimatedKg },
      include: { product: true },
    });
    return presentCrop(saved);
  });

  app.get("/me/sales", { preHandler: requireRoles(ctx, "farmer") }, async (req) => {
    const user = await ctx.prisma.user.findUnique({ where: { id: req.user.sub } });
    const crops = await ctx.prisma.farmerCrop.findMany({
      where: { farmerId: req.user.sub },
      include: { product: true },
    });
    if (!user || crops.length === 0) return { sales: [] };
    const productIds = crops.map((crop) => crop.productId);
    const [demands, quotes] = await Promise.all([
      ctx.prisma.demand.findMany({
        where: { productId: { in: productIds }, status: "open", offeredPrice: { not: null } },
        include: { buyer: true },
      }),
      ctx.prisma.mandiQuote.findMany({
        where: { productId: { in: productIds }, quotedOn: { lte: new Date() } },
        include: { mandi: true },
        orderBy: { quotedOn: "desc" },
      }),
    ]);
    const seenMandi = new Set<string>();
    return {
      sales: crops.map((crop) => {
        const candidates: SaleCandidate[] = [];
        for (const demand of demands) {
          if (demand.productId !== crop.productId || demand.offeredPrice == null) continue;
          const role: SaleRole = demand.buyer.role === "wholesaler" ? "wholesaler" : "retailer";
          candidates.push({
            id: demand.id,
            kind: "demand",
            buyerRole: role,
            buyerName: demand.buyer.orgName || demand.buyer.name,
            district: demand.deliveryDistrict,
            state: demand.deliveryState,
            price: num(demand.offeredPrice),
            unit: demand.unit,
            quantity: num(demand.quantity),
            distanceKm: tripKm(user.district, user.state, { district: demand.deliveryDistrict, state: demand.deliveryState }),
            neededBy: demand.neededBy.toISOString().slice(0, 10),
          });
        }
        for (const quote of quotes) {
          if (quote.productId !== crop.productId || quote.unit === "piece") continue;
          const key = `${quote.mandiId}:${quote.productId}`;
          if (seenMandi.has(key)) continue;
          seenMandi.add(key);
          candidates.push({
            id: quote.id,
            kind: "mandi",
            buyerRole: "mandi",
            buyerName: quote.mandi.name,
            district: quote.mandi.district,
            state: quote.mandi.state,
            price: num(quote.modalPrice),
            unit: quote.unit,
            quantity: null,
            distanceKm: tripKm(user.district, user.state, {
              district: quote.mandi.district,
              state: quote.mandi.state,
              latitude: quote.mandi.latitude,
              longitude: quote.mandi.longitude,
            }),
            neededBy: null,
          });
        }
        const basis = crop.product.defaultUnit === "piece" ? "piece" : "kg";
        return {
          productId: crop.productId,
          suggestion: bestSale({ category: crop.product.category, basis, candidates }),
        };
      }),
    };
  });

  app.delete("/me/crops/:id", { preHandler: requireRoles(ctx, "farmer") }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = await ctx.prisma.farmerCrop.findFirst({ where: { id, farmerId: req.user.sub } });
    if (!existing) return reply.code(404).send({ error: "Crop not found" });
    await ctx.prisma.farmerCrop.delete({ where: { id } });
    return { ok: true };
  });

  app.get("/farmers", { preHandler: requireRoles(ctx, "retailer", "wholesaler", "standards_body") }, async (req, reply) => {
    const parsed = readFarmerQuery(req.query);
    if ("error" in parsed) return reply.code(400).send({ error: parsed.error });
    const farmers = (await loadFarmers(ctx, parsed)).filter((farmer) => !parsed.scale || farmer.scale === parsed.scale);
    return { farmers };
  });

  app.get("/farmers/stats", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const parsed = readFarmerQuery(req.query);
    if ("error" in parsed) return reply.code(400).send({ error: parsed.error });
    const farmers = await loadFarmers(ctx, { ...parsed, scale: undefined });
    const counted = parsed.scale ? farmers.filter((farmer) => farmer.scale === parsed.scale) : farmers;
    return summarizeFarmers(counted.map(toStat));
  });

  app.get("/advice", { preHandler: requireUser(ctx) }, async (req) => {
    const cards = (await ctx.prisma.advice.findMany({ orderBy: { slug: "asc" } })).map(presentAdvice);
    if (req.user.role !== "farmer") {
      const parsed = readFarmerQuery(req.query);
      const query = "error" in parsed ? {} : parsed;
      const product = query.productId
        ? await ctx.prisma.product.findUnique({ where: { id: query.productId }, select: { category: true } })
        : null;
      return {
        advice: matchAdvice(cards, {
          categories: product ? [product.category] : [],
          scale: query.scale ?? null,
          state: query.state ?? "",
        }),
      };
    }
    const mine = await ctx.prisma.farmerCrop.findMany({
      where: { farmerId: req.user.sub },
      include: { product: true },
    });
    const user = await ctx.prisma.user.findUnique({ where: { id: req.user.sub }, select: { state: true } });
    const crops = mine.map(presentCrop);
    const area = crops.reduce((sum, crop) => sum + crop.areaHectare, 0);
    return {
      scale: crops.length ? holdingScale(area) : null,
      advice: matchAdvice(cards, {
        categories: [...new Set(crops.map((crop) => crop.category))],
        scale: crops.length ? holdingScale(area) : null,
        state: user?.state ?? "",
      }),
    };
  });
}

function presentAdvice(row: {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  topic: AdviceCard["topic"];
  category: string | null;
  scales: FarmScale[];
  states: string[];
}): AdviceCard {
  return row;
}

function readFarmerQuery(query: unknown): {
  state?: string;
  district?: string;
  productId?: string;
  scale?: FarmScale;
  error?: string;
} {
  const raw = queryRecord(query);
  const input = {
    state: raw.state || undefined,
    district: raw.district || undefined,
    productId: raw.productId || undefined,
    scale: raw.scale || undefined,
  };
  const parsed = farmerQuerySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  if (parsed.data.state && !matchIndianState(parsed.data.state)) return { error: "Choose a state" };
  return parsed.data;
}

async function loadFarmers(
  ctx: AppContext,
  query: { state?: string; district?: string; productId?: string },
) {
  const users = await ctx.prisma.user.findMany({
    where: {
      role: "farmer",
      ...(query.state ? { state: query.state } : {}),
      ...(query.district ? { district: { equals: query.district, mode: "insensitive" } } : {}),
      ...(query.productId ? { crops: { some: { productId: query.productId } } } : {}),
    },
    include: { crops: { include: { product: true } } },
    orderBy: { name: "asc" },
  });
  return users.map(presentFarmer);
}

function tripKm(
  fromDistrict: string,
  fromState: string,
  to: { district: string; state: string; latitude?: number; longitude?: number },
): number {
  const origin = placePoint(fromDistrict, fromState);
  const dest =
    to.latitude != null && to.longitude != null
      ? { latitude: to.latitude, longitude: to.longitude }
      : placePoint(to.district, to.state);
  if (origin && dest) return distanceKm(origin, dest);
  if (fromDistrict.trim().toLowerCase() === to.district.trim().toLowerCase() && fromState.trim().toLowerCase() === to.state.trim().toLowerCase()) {
    return 0;
  }
  if (fromState.trim().toLowerCase() === to.state.trim().toLowerCase()) return 120;
  return 500;
}

function toStat(farmer: ReturnType<typeof presentFarmer>): FarmerStatInput {
  return {
    id: farmer.id,
    district: farmer.district,
    state: farmer.state,
    crops: farmer.crops.map((crop) => ({
      productId: crop.productId,
      nameEn: crop.nameEn,
      nameHi: crop.nameHi,
      slug: crop.slug,
      areaHectare: crop.areaHectare,
      estimatedKg: crop.estimatedKg,
    })),
  };
}
