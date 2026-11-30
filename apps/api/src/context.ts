import type { PrismaClient } from "@prisma/client";
import type { AppConfig } from "./config.js";
import type { SearchService } from "./lib/search.js";

export type AppContext = {
  prisma: PrismaClient;
  search: SearchService;
  config: Pick<AppConfig, "jwtSecret" | "farmerOrigin" | "buyerOrigin" | "devOtp" | "exposeDevOtp" | "smsWebhookUrl">;
};
