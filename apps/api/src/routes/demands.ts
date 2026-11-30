import {
  createDemandSchema,
  dateOnly,
  demandQuerySchema,
  normalizeQuery,
  todayIso,
  updateDemandSchema,
} from "@farmer/shared";
import type { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { requireRoles, requireUser } from "../lib/guards.js";
import { parseBody, queryRecord } from "../lib/http.js";
import { presentDemand } from "../lib/present.js";

const include = { buyer: true, product: true } satisfies Prisma.DemandInclude;

export async function demandRoutes(app: FastifyInstance, ctx: AppContext) {
  app.get("/demands", { preHandler: requireUser(ctx) }, async (req, reply) => {
    const query = parseBody(demandQuerySchema, queryRecord(req.query), reply);
    if (!query) return;

    const where: Prisma.DemandWhereInput = {
      status: query.status ?? "open",
    };
    if (query.state) where.deliveryState = query.state;
    if (query.productId) where.productId = query.productId;
    if (query.neededByFrom || query.neededByTo) {
      where.neededBy = {};
      if (query.neededByFrom) where.neededBy.gte = dateOnly(query.neededByFrom);
      if (query.neededByTo) where.neededBy.lte = dateOnly(query.neededByTo, true);
    }
    if (query.scope === "mine") {
      where.OR = [
        { buyerId: req.user.sub },
        ...(req.user.orgName ? [{ buyer: { orgName: req.user.orgName } }] : []),
      ];
    }
    const q = normalizeQuery(query.q ?? "");
    if (q) {
      try {
        const ids = await ctx.search.search(q);
        if (ids.length === 0) return { demands: [] };
        if (query.productId) {
          where.productId = ids.includes(query.productId) ? query.productId : { in: [] };
        } else {
          where.productId = { in: ids };
        }
      } catch (error) {
        req.log.error(error);
        return reply.code(503).send({ error: "Search is unavailable" });
      }
    }

    const demands = await ctx.prisma.demand.findMany({
      where,
      include,
      orderBy: { neededBy: "asc" },
      take: 100,
    });
    return { demands: demands.map(presentDemand) };
  });

  app.post(
    "/demands",
    { preHandler: requireRoles(ctx, "retailer", "wholesaler") },
    async (req, reply) => {
      const body = parseBody(createDemandSchema, req.body, reply);
      if (!body) return;
      if (body.neededBy < todayIso()) {
        return reply.code(400).send({ error: "Needed-by date cannot be in the past" });
      }
      const product = await ctx.prisma.product.findUnique({ where: { id: body.productId } });
      if (!product) return reply.code(400).send({ error: "Choose a crop from search" });
      const demand = await ctx.prisma.demand.create({
        data: {
          buyerId: req.user.sub,
          productId: product.id,
          quantity: body.quantity,
          unit: body.unit,
          neededBy: dateOnly(body.neededBy),
          deliveryDistrict: body.deliveryDistrict,
          deliveryState: body.deliveryState,
          note: body.note ?? null,
          variety: body.variety ?? null,
          grade: body.grade ?? null,
          offeredPrice: body.offeredPrice ?? null,
        },
        include,
      });
      return reply.code(201).send({ demand: presentDemand(demand) });
    },
  );

  app.patch(
    "/demands/:id",
    { preHandler: requireRoles(ctx, "retailer", "wholesaler") },
    async (req, reply) => {
      const body = parseBody(updateDemandSchema, req.body, reply);
      if (!body) return;
      const { id } = req.params as { id: string };
      const demand = await ctx.prisma.demand.findUnique({ where: { id }, include });
      if (!demand) return reply.code(404).send({ error: "Requirement not found" });
      const sameUser = demand.buyerId === req.user.sub;
      const sameOrg = Boolean(demand.buyer.orgName && demand.buyer.orgName === req.user.orgName);
      if (!sameUser && !sameOrg) {
        return reply.code(403).send({ error: "You can only update requirements from your organisation" });
      }
      if (demand.status !== "open") {
        return reply.code(400).send({ error: "This requirement is already closed" });
      }
      const updated = await ctx.prisma.demand.update({
        where: { id },
        data: { status: body.status },
        include,
      });
      return { demand: presentDemand(updated) };
    },
  );
}
