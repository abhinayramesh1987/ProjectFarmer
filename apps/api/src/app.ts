import cors from "@fastify/cors";
import type { PrismaClient } from "@prisma/client";
import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config.js";
import { type AppContext } from "./context.js";
import type { SearchService } from "./lib/search.js";
import { authRoutes } from "./routes/auth.js";
import { demandRoutes } from "./routes/demands.js";
import { farmerRoutes } from "./routes/farmers.js";
import { mandiRoutes } from "./routes/mandis.js";
import { priceRoutes } from "./routes/prices.js";
import { productRoutes } from "./routes/products.js";
import "./types.js";

export type { AppContext };

export async function buildApp(ctx: AppContext, logger = false): Promise<FastifyInstance> {
  const app = Fastify({ logger });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed =
        origin === ctx.config.farmerOrigin ||
        origin === ctx.config.buyerOrigin ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      callback(null, allowed);
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  app.setErrorHandler((error, req, reply) => {
    req.log.error(error);
    if (reply.sent) return;
    return reply.code(500).send({ error: "Something went wrong" });
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: "Not found" }));

  app.get("/health", async () => ({ ok: true }));
  await authRoutes(app, ctx);
  await productRoutes(app, ctx);
  await demandRoutes(app, ctx);
  await priceRoutes(app, ctx);
  await mandiRoutes(app, ctx);
  await farmerRoutes(app, ctx);
  return app;
}

export function contextFrom(prisma: PrismaClient, search: SearchService, config: AppConfig): AppContext {
  return {
    prisma,
    search,
    config: {
      jwtSecret: config.jwtSecret,
      farmerOrigin: config.farmerOrigin,
      buyerOrigin: config.buyerOrigin,
      devOtp: config.devOtp,
      exposeDevOtp: config.exposeDevOtp,
      smsWebhookUrl: config.smsWebhookUrl,
    },
  };
}
