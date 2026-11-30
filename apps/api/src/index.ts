import { PrismaClient } from "@prisma/client";
import { buildApp, contextFrom } from "./app.js";
import { loadConfig } from "./config.js";
import { reindexProducts } from "./lib/indexer.js";
import { createSearch } from "./lib/search.js";

const config = loadConfig();
const prisma = new PrismaClient();
const search = createSearch(config.meiliHost, config.meiliKey);
const app = await buildApp(contextFrom(prisma, search, config), true);

try {
  const count = await reindexProducts(prisma, search);
  app.log.info({ count }, "search index ready");
} catch (error) {
  app.log.error(error, "search index not ready");
}

await listenWhenFree(config.port);

async function listenWhenFree(port: number) {
  const host = "0.0.0.0";
  for (let attempt = 0; attempt < 25; attempt += 1) {
    try {
      await app.listen({ port, host });
      return;
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code !== "EADDRINUSE" || attempt === 24) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void app.close().finally(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  });
}
