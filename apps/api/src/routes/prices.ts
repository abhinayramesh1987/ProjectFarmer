import { createPriceSchema, dateOnly, pickCurrentPrice } from "@farmer/shared";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { requireRoles, requireUser } from "../lib/guards.js";
import { parseBody, queryRecord } from "../lib/http.js";
import { presentPrice, toCandidate } from "../lib/present.js";

export async function priceRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/prices", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const query = queryRecord(req.query);
    const state = query.state?.trim() || null;
    if (query.productId && query.history === "1") {
      const rows = await ctx.prisma.referencePrice.findMany({
        where: { productId: query.productId },
        include: { setBy: true, product: true },
        orderBy: { effectiveFrom: "desc" },
        take: 30,
      });
      if (rows.length === 0) {
        const product = await ctx.prisma.product.findUnique({ where: { id: query.productId } });
        if (!product) return reply.code(404).send({ error: "Crop not found" });
      }
      return {
        history: rows.map((row) => presentPrice({ ...toCandidate(row), setByName: row.setBy.name })),
      };
    }

    const products = await ctx.prisma.product.findMany({
      where: query.productId ? { id: query.productId } : undefined,
      include: { prices: { include: { setBy: true } }, localNames: true },
      orderBy: { nameEn: "asc" },
    });
    return {
      prices: products.map((product) => {
        const current = pickCurrentPrice(product.prices.map(toCandidate), state);
        const row = product.prices.find((price) => price.id === current?.id);
        return {
          product: {
            id: product.id,
            slug: product.slug,
            nameEn: product.nameEn,
            nameHi: product.nameHi,
            defaultUnit: product.defaultUnit,
            aliases: product.aliases,
            localNames: product.localNames.map((name) => ({ language: name.language, label: name.label })),
          },
          current: current ? presentPrice({ ...current, setByName: row?.setBy.name }) : null,
        };
      }),
    };
  });

  app.post("/prices", { preHandler: requireRoles(ctx, "standards_body") }, async (req, reply) => {
    const body = parseBody(createPriceSchema, req.body, reply);
    if (!body) return;
    const product = await ctx.prisma.product.findUnique({ where: { id: body.productId } });
    if (!product) return reply.code(400).send({ error: "Choose a crop from search" });
    const created = await ctx.prisma.referencePrice.create({
      data: {
        productId: product.id,
        price: body.price,
        unit: body.unit,
        currency: "INR",
        state: body.state,
        effectiveFrom: dateOnly(body.effectiveFrom),
        setById: req.user.sub,
      },
      include: { setBy: true },
    });
    return reply.code(201).send({
      price: presentPrice({ ...toCandidate(created), setByName: created.setBy.name }),
    });
  });
}
