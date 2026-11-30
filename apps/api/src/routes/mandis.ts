import {
  buildMandiBoard,
  importMandiSchema,
  mandiQuerySchema,
  placePoint,
  type MandiQuoteInput,
} from "@farmer/shared";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { importMandiCsv } from "../lib/mandi-import.js";
import { requireRoles, requireUser } from "../lib/guards.js";
import { parseBody, queryRecord } from "../lib/http.js";

function money(value: { toString(): string } | number) {
  return Number(value);
}

export async function mandiRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/mandi-prices", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const parsed = mandiQuerySchema.safeParse(queryRecord(req.query));
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? "Invalid input" });
    }
    const query = parsed.data;
    const origin = placePoint(query.district, query.state);
    if (!origin) return reply.code(400).send({ error: "No map point for this district yet" });

    const product = await ctx.prisma.product.findUnique({ where: { id: query.productId }, select: { id: true } });
    if (!product) return reply.code(404).send({ error: "Crop not found" });

    const rows = await ctx.prisma.mandiQuote.findMany({
      where: { productId: product.id },
      include: { mandi: true },
      orderBy: { quotedOn: "desc" },
    });
    const quotes: MandiQuoteInput[] = rows.map((row) => ({
      id: row.id,
      mandiId: row.mandiId,
      mandiName: row.mandi.name,
      district: row.mandi.district,
      state: row.mandi.state,
      latitude: row.mandi.latitude,
      longitude: row.mandi.longitude,
      minPrice: money(row.minPrice),
      modalPrice: money(row.modalPrice),
      maxPrice: money(row.maxPrice),
      unit: row.unit,
      quotedOn: row.quotedOn,
    }));
    return {
      origin,
      radiusKm: query.radiusKm,
      freightPerKm: query.freightPerKm,
      quotes: buildMandiBoard({
        quotes,
        origin,
        radiusKm: query.radiusKm,
        freightPerKm: query.freightPerKm,
      }),
    };
  });

  app.post("/mandi-prices/import", { preHandler: requireRoles(ctx, "standards_body") }, async (req, reply) => {
    const body = parseBody(importMandiSchema, req.body, reply);
    if (!body) return;
    const result = await importMandiCsv(ctx.prisma, body.csv);
    if (result.imported === 0) {
      return reply.code(400).send({ ...result, error: result.errors[0]?.message ?? "Nothing was imported" });
    }
    return result;
  });
}
