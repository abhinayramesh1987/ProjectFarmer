import type { Role } from "@farmer/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AppContext } from "../context.js";
import { verifyAuthToken } from "./jwt.js";

export function requireRoles(ctx: AppContext, ...allowed: Role[]) {
  return async function (req: FastifyRequest, reply: FastifyReply) {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "Sign in required" });
    }
    try {
      req.user = await verifyAuthToken(header.slice("Bearer ".length), ctx.config.jwtSecret);
    } catch {
      return reply.code(401).send({ error: "Sign in required" });
    }
    if (!allowed.includes(req.user.role)) {
      return reply.code(403).send({ error: "You cannot do that with this account" });
    }
  };
}

export function requireUser(ctx: AppContext) {
  return requireRoles(ctx, "farmer", "retailer", "wholesaler", "standards_body");
}
