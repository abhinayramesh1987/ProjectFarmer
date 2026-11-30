import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildApp, type AppContext } from "../src/app.js";
import { signAuthToken } from "../src/lib/jwt.js";

const secret = "test-secret";

function deadPrisma(): PrismaClient {
  return new Proxy({} as PrismaClient, {
    get() {
      return () => {
        throw new Error("database should not be used");
      };
    },
  });
}

async function testApp() {
  const ctx: AppContext = {
    prisma: deadPrisma(),
    search: {
      ensureSettings: async () => {},
      replaceAll: async () => {},
      search: async () => [],
    },
    config: {
      jwtSecret: secret,
      farmerOrigin: "http://localhost:3000",
      buyerOrigin: "http://localhost:3001",
      exposeDevOtp: false,
    },
  };
  return buildApp(ctx);
}

async function bearer(role: "farmer" | "retailer" | "wholesaler" | "standards_body") {
  const token = await signAuthToken(
    { sub: "user-1", role, phone: "9000000001", name: "Test", orgName: null, state: "Maharashtra" },
    secret,
  );
  return { authorization: `Bearer ${token}` };
}

describe("role guards", () => {
  it("rejects missing tokens", async () => {
    const app = await testApp();
    const res = await app.inject({ method: "POST", url: "/demands", payload: {} });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it("blocks farmers and the standards body from posting demand", async () => {
    const app = await testApp();
    for (const role of ["farmer", "standards_body"] as const) {
      const res = await app.inject({
        method: "POST",
        url: "/demands",
        headers: await bearer(role),
        payload: {},
      });
      expect(res.statusCode).toBe(403);
    }
    await app.close();
  });

  it("blocks everyone except the standards body from publishing prices", async () => {
    const app = await testApp();
    for (const role of ["farmer", "retailer", "wholesaler"] as const) {
      const res = await app.inject({
        method: "POST",
        url: "/prices",
        headers: await bearer(role),
        payload: {},
      });
      expect(res.statusCode).toBe(403);
    }
    await app.close();
  });

  it("lets a retailer reach demand validation and a standards account reach price validation", async () => {
    const app = await testApp();
    const demand = await app.inject({
      method: "POST",
      url: "/demands",
      headers: await bearer("retailer"),
      payload: {},
    });
    const price = await app.inject({
      method: "POST",
      url: "/prices",
      headers: await bearer("standards_body"),
      payload: {},
    });
    expect(demand.statusCode).toBe(400);
    expect(price.statusCode).toBe(400);
    await app.close();
  });

  it("blocks everyone except the standards body from importing mandi prices", async () => {
    const app = await testApp();
    for (const role of ["farmer", "retailer", "wholesaler"] as const) {
      const res = await app.inject({
        method: "POST",
        url: "/mandi-prices/import",
        headers: await bearer(role),
        payload: { csv: "market,district,state,latitude,longitude,crop,unit,min,modal,max,quotedOn" },
      });
      expect(res.statusCode).toBe(403);
    }
    const missing = await app.inject({ method: "POST", url: "/mandi-prices/import", payload: { csv: "x" } });
    expect(missing.statusCode).toBe(401);
    const invalid = await app.inject({
      method: "POST",
      url: "/mandi-prices/import",
      headers: await bearer("standards_body"),
      payload: {},
    });
    expect(invalid.statusCode).toBe(400);
    await app.close();
  });

  it("rejects a mandi query that is not signed in or not a distance band", async () => {
    const app = await testApp();
    const missing = await app.inject({ method: "GET", url: "/mandi-prices" });
    expect(missing.statusCode).toBe(401);
    const band = await app.inject({
      method: "GET",
      url: "/mandi-prices?productId=crop-1&district=Nashik&state=Maharashtra&radiusKm=15",
      headers: await bearer("farmer"),
    });
    expect(band.statusCode).toBe(400);
    await app.close();
  });
});
