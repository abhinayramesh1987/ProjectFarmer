import {
  estimateHarvestKg,
  holdingScale,
  matchAdvice,
  summarizeFarmers,
  type AdviceCard,
} from "@farmer/shared";
import { describe, expect, it } from "vitest";
import { buildApp, type AppContext } from "../src/app.js";
import { signAuthToken } from "../src/lib/jwt.js";
import { adviceSeed } from "../src/seed/advice.js";

const secret = "test-secret";

function deadPrisma() {
  return new Proxy({} as AppContext["prisma"], {
    get() {
      return () => {
        throw new Error("database should not be used");
      };
    },
  });
}

async function app() {
  const ctx: AppContext = {
    prisma: deadPrisma(),
    search: { ensureSettings: async () => {}, replaceAll: async () => {}, search: async () => [] },
    config: {
      jwtSecret: secret,
      farmerOrigin: "http://localhost:3000",
      buyerOrigin: "http://localhost:3001",
      exposeDevOtp: false,
    },
  };
  return buildApp(ctx);
}

async function bearer(role: "farmer" | "retailer") {
  const token = await signAuthToken({ sub: "user-1", role, phone: "9000000001", name: "Test", orgName: null, state: "Maharashtra" }, secret);
  return { authorization: `Bearer ${token}` };
}

const cards = adviceSeed.map((card, index) => ({ ...card, id: String(index), scales: [...card.scales], states: [...card.states] })) as AdviceCard[];

describe("holding and harvest", () => {
  it("groups land the way the agriculture census does", () => {
    expect(holdingScale(1.99)).toBe("small");
    expect(holdingScale(2)).toBe("medium");
    expect(holdingScale(9.99)).toBe("medium");
    expect(holdingScale(10)).toBe("large");
  });

  it("estimates harvest from area and the crop's average yield", () => {
    expect(estimateHarvestKg("onion", "vegetable", 1.2)).toBe(19200);
    expect(estimateHarvestKg("wheat", "cereal", 12)).toBe(42000);
    expect(estimateHarvestKg("unknown", "pulse", 2)).toBe(1800);
  });

  it("counts farmers by scale, crop, and district", () => {
    const summary = summarizeFarmers([
      {
        id: "ramesh",
        district: "Nashik",
        state: "Maharashtra",
        crops: [{ productId: "onion", nameEn: "Onion", nameHi: "प्याज", areaHectare: 1.2, estimatedKg: 19200 }],
      },
      {
        id: "suman",
        district: "Pune",
        state: "Maharashtra",
        crops: [{ productId: "wheat", nameEn: "Wheat", nameHi: "गेहूं", areaHectare: 12, estimatedKg: 42000 }],
      },
      { id: "new", district: "Nashik", state: "Maharashtra", crops: [] },
    ]);
    expect(summary).toMatchObject({
      farmers: 3,
      withCrops: 2,
      withoutCrops: 1,
      areaHectare: 13.2,
      estimatedKg: 61200,
      byScale: { small: 1, medium: 0, large: 1 },
    });
    expect(summary.byCrop.map((crop) => crop.nameEn)).toEqual(["Onion", "Wheat"]);
    expect(summary.byDistrict).toEqual([
      { district: "Nashik", state: "Maharashtra", farmers: 2 },
      { district: "Pune", state: "Maharashtra", farmers: 1 },
    ]);
  });

  it("shows a small onion farmer the onion advice, not the large-wheat drill", () => {
    const matched = matchAdvice(cards, { categories: ["vegetable"], scale: "small", state: "Maharashtra" }).map((card) => card.slug);
    expect(matched).toContain("onion-nursery");
    expect(matched).toContain("drip-vegetable");
    expect(matched).toContain("soil-test");
    expect(matched).not.toContain("wheat-seed-drill");
  });

  it("keeps general advice for a farmer who has not added a crop", () => {
    const matched = matchAdvice(cards, { categories: [], scale: null, state: "Maharashtra" }).map((card) => card.slug);
    expect(matched).toEqual(["soil-test", "kisan-call"]);
  });
});

describe("farmer routes", () => {
  it("keeps the farmer directory to buyers and the standards body", async () => {
    const api = await app();
    const missing = await api.inject({ method: "GET", url: "/farmers" });
    expect(missing.statusCode).toBe(401);
    const farmer = await api.inject({ method: "GET", url: "/farmers", headers: await bearer("farmer") });
    expect(farmer.statusCode).toBe(403);
    const own = await api.inject({ method: "GET", url: "/me/crops", headers: await bearer("retailer") });
    expect(own.statusCode).toBe(403);
    await api.close();
  });

  it("rejects a crop record with no land", async () => {
    const api = await app();
    const res = await api.inject({
      method: "POST",
      url: "/me/crops",
      headers: await bearer("farmer"),
      payload: { productId: "onion", areaHectare: 0 },
    });
    expect(res.statusCode).toBe(400);
    const stats = await api.inject({
      method: "GET",
      url: "/farmers/stats?state=Texas",
      headers: await bearer("retailer"),
    });
    expect(stats.statusCode).toBe(400);
    await api.close();
  });
});
