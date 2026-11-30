export type AppConfig = {
  databaseUrl: string;
  meiliHost: string;
  meiliKey: string;
  jwtSecret: string;
  port: number;
  farmerOrigin: string;
  buyerOrigin: string;
  devOtp?: string;
  exposeDevOtp: boolean;
  smsWebhookUrl?: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  assertProduction(env);
  return {
    databaseUrl,
    meiliHost: env.MEILI_HOST ?? "http://localhost:7700",
    meiliKey: env.MEILI_API_KEY ?? "dev-master-key",
    jwtSecret: env.JWT_SECRET ?? "dev-secret-change-me",
    port: Number(env.PORT ?? 4000),
    farmerOrigin: env.FARMER_ORIGIN ?? "http://localhost:3000",
    buyerOrigin: env.BUYER_ORIGIN ?? "http://localhost:3001",
    devOtp: env.DEV_OTP || undefined,
    exposeDevOtp: env.NODE_ENV !== "production",
    smsWebhookUrl: env.SMS_WEBHOOK_URL || undefined,
  };
}

function assertProduction(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV !== "production") return;
  if (!env.JWT_SECRET || env.JWT_SECRET === "dev-secret-change-me") {
    throw new Error("Set JWT_SECRET before running in production");
  }
  if (!env.MEILI_API_KEY || env.MEILI_API_KEY === "dev-master-key") {
    throw new Error("Set MEILI_API_KEY before running in production");
  }
  if (env.DEV_OTP) {
    throw new Error("Unset DEV_OTP before running in production");
  }
}
