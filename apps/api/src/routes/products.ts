import { normalizeQuery, searchQuerySchema } from "@farmer/shared";
import type { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { requireUser } from "../lib/guards.js";
import { parseBody, queryRecord } from "../lib/http.js";
import { presentDemand, presentPrice, presentProduct, toCandidate } from "../lib/present.js";

const productInclude = {
  localNames: true,
  prices: { include: { setBy: true } },
} satisfies Prisma.ProductInclude;

export async function productRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/products/search", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const query = parseBody(searchQuerySchema, queryRecord(req.query), reply);
    if (!query) return;
    const state = query.state?.trim() || req.user.state || null;
    const q = normalizeQuery(query.q ?? "");

    try {
      if (!q) {
        const rows = await ctx.prisma.product.findMany({
          where: query.category ? { category: query.category } : undefined,
          include: productInclude,
          orderBy: { nameEn: "asc" },
          take: 200,
        });
        const counts = await openCounts(
          ctx,
          rows.map((row) => row.id),
        );
        return { results: rows.map((row) => presentProduct(row, state, counts.get(row.id) ?? 0)) };
      }

      const ids = await ctx.search.search(q, query.category);
      if (ids.length === 0) return { results: [] };
      const rows = await ctx.prisma.product.findMany({
        where: { id: { in: ids } },
        include: productInclude,
      });
      const byId = new Map(rows.map((row) => [row.id, row]));
      const counts = await openCounts(ctx, ids);
      return {
        results: ids
          .map((id) => byId.get(id))
          .filter((row): row is NonNullable<typeof row> => Boolean(row))
          .map((row) => presentProduct(row, state, counts.get(row.id) ?? 0)),
      };
    } catch (error) {
      req.log.error(error);
      return reply.code(503).send({ error: "Search is unavailable" });
    }
  });

  app.get("/products/:id", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const state = queryRecord(req.query).state?.trim() || req.user.state || null;
    const product = await ctx.prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });
    if (!product) return reply.code(404).send({ error: "Crop not found" });
    const demands = await ctx.prisma.demand.findMany({
      where: { productId: id, status: "open" },
      include: { buyer: true, product: true },
      orderBy: { neededBy: "asc" },
      take: 50,
    });
    const history = [...product.prices]
      .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())
      .slice(0, 12)
      .map((price) => presentPrice({ ...toCandidate(price), setByName: price.setBy.name }));
    return {
      product: presentProduct(product, state, demands.length),
      demands: demands.map(presentDemand),
      priceHistory: history,
    };
  });
}

async function openCounts(ctx: AppContext, ids: string[]) {
  if (ids.length === 0) return new Map<string, number>();
  const grouped = await ctx.prisma.demand.groupBy({
    by: ["productId"],
    where: { status: "open", productId: { in: ids } },
    _count: { _all: true },
  });
  return new Map(grouped.map((row) => [row.productId, row._count._all]));
}
