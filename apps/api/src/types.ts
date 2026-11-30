import type { AuthToken } from "./lib/jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    user: AuthToken;
  }
}

export {};
