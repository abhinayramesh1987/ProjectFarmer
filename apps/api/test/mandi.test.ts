import {
  buildMandiBoard,
  distanceKm,
  inRadius,
  netRealization,
  parseMandiCsv,
  placePoint,
  pricePerQuintal,
  type MandiQuoteInput,
  type RadiusBand,
} from "@farmer/shared";
import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildApp, type AppContext } from "../src/app.js";
import { importMandiCsv } from "../src/lib/mandi-import.js";
import { signAuthToken } from "../src/lib/jwt.js";

const header = "market,district,state,latitude,longitude,crop,unit,min,modal,max,quotedOn";

function csvRow(overrides: Partial<Record<string, string>> = {}) {
  const cells = {
    market: "Lasalgaon",
    district: "Nashik",
    state: "Maharashtra",
    latitude: "20.14",
    longitude: "74.24",
    crop: "onion",
    unit: "kg",
    min: "30",
    modal: "34",
    max: "40",
    quotedOn: "2026-11-28",
    ...overrides,
  };
  return [
    cells.market,
    cells.district,
    cells.state,
    cells.latitude,
    cells.longitude,
    cells.crop,
    cells.unit,
    cells.min,
    cells.modal,
    cells.max,
    cells.quotedOn,
  ].join(",");
}

describe("distance and freight", () => {
  it("is zero at the same point and about 111 km per degree of latitude", () => {
    expect(distanceKm({ latitude: 20, longitude: 73 }, { latitude: 20, longitude: 73 })).toBe(0);
    expect(distanceKm({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeCloseTo(111.19, 1);
  });

  it("includes the band edge and excludes the next metre", () => {
    for (const band of [10, 50, 200] as const) {
      expect(inRadius(0, band)).toBe(true);
      expect(inRadius(band, band)).toBe(true);
      expect(inRadius(band + 0.001, band)).toBe(false);
    }
    expect(inRadius(50, 10)).toBe(false);
  });

  it("converts kg, quintal, and tonne onto one quintal", () => {
    expect(pricePerQuintal(34, "kg")).toBe(3400);
    expect(pricePerQuintal(1.5, "kg")).toBe(150);
    expect(pricePerQuintal(2275, "quintal")).toBe(2275);
    expect(pricePerQuintal(5000, "tonne")).toBe(500);
  });

  it("subtracts freight for the trip and keeps a loss visible", () => {
    expect(netRealization(34, "kg", 0, 2)).toBe(3400);
    expect(netRealization(34, "kg", 50, 2)).toBe(3300);
    expect(netRealization(34, "kg", 2000, 2)).toBe(-600);
    expect(netRealization(10, "quintal", 10, 1)).toBe(0);
    expect(netRealization(5000, "tonne", 0, 0)).toBe(500);
  });

  it("finds a district point without caring about case or extra spaces", () => {
    expect(placePoint(" Nashik ", "Maharashtra")).toEqual({ latitude: 19.9975, longitude: 73.7898 });
    expect(placePoint("nashik", "maharashtra")?.latitude).toBe(19.9975);
    expect(placePoint("Satara", "Maharashtra")).toBeNull();
    expect(placePoint("Nashik", "Delhi")).toBeNull();
  });
});

describe("parseMandiCsv", () => {
  it("parses a valid sheet, a BOM, and Windows line endings", () => {
    const parsed = parseMandiCsv(`\uFEFF${header}\r\n${csvRow()}\r\n\r\n`);
    expect(parsed.headerError).toBe(false);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ market: "Lasalgaon", crop: "onion", min: 30, modal: 34, max: 40 });
  });

  it("rejects a missing or wrong header before reading rows", () => {
    expect(parseMandiCsv("   \n").headerError).toBe(true);
    expect(parseMandiCsv("").headerError).toBe(true);
    const wrong = parseMandiCsv(`market,district\n${csvRow()}`);
    expect(wrong.headerError).toBe(true);
    expect(wrong.rows).toEqual([]);
  });

  it("reports each bad row and keeps the good one", () => {
    const parsed = parseMandiCsv(
      [
        header,
        csvRow(),
        csvRow({ market: "X" }),
        "too,few",
        csvRow({ state: "Maharastra" }),
        csvRow({ latitude: "91" }),
        csvRow({ latitude: "-91" }),
        csvRow({ longitude: "181" }),
        csvRow({ latitude: "north" }),
        csvRow({ crop: "Onion" }),
        csvRow({ unit: "KG" }),
        csvRow({ min: "0" }),
        csvRow({ modal: "-1" }),
        csvRow({ max: "1.234" }),
        csvRow({ min: "40", modal: "34", max: "50" }),
        csvRow({ min: "30", modal: "50", max: "40" }),
        csvRow({ min: "34", modal: "34", max: "34" }),
        csvRow({ quotedOn: "2026-02-31" }),
        csvRow({ quotedOn: "28-11-2026" }),
      ].join("\n"),
    );
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[1]?.min).toBe(34);
    const messages = parsed.errors.map((error) => error.message);
    expect(messages).toEqual([
      "Enter a market name",
      "Expected 11 columns",
      "Choose a state",
      "Latitude must be between -90 and 90",
      "Latitude must be between -90 and 90",
      "Longitude must be between -180 and 180",
      "Latitude must be between -90 and 90",
      "Use the crop slug, such as onion",
      "Unit must be kg, quintal, or tonne",
      "Prices must be positive numbers with at most 2 decimals",
      "Prices must be positive numbers with at most 2 decimals",
      "Prices must be positive numbers with at most 2 decimals",
      "Min cannot exceed modal",
      "Modal cannot exceed max",
      "Choose a date",
      "Choose a date",
    ]);
  });
});

function quote(partial: Partial<MandiQuoteInput> & Pick<MandiQuoteInput, "id" | "mandiId">): MandiQuoteInput {
  return {
    mandiName: partial.mandiId,
    district: "Nashik",
    state: "Maharashtra",
    latitude: 20,
    longitude: 73.79,
    minPrice: 30,
    modalPrice: 34,
    maxPrice: 40,
    unit: "kg",
    quotedOn: new Date("2026-11-28T00:00:00.000Z"),
    ...partial,
  };
}

const origin = { latitude: 20, longitude: 73.79 };
const now = new Date("2026-11-28T12:00:00.000Z");

function board(quotes: MandiQuoteInput[], radiusKm: RadiusBand, freightPerKm = 0) {
  return buildMandiBoard({ quotes, origin, radiusKm, freightPerKm, now });
}

describe("buildMandiBoard", () => {
  it("keeps the latest quote, drops a future quote, and lets the first tied quote win", () => {
    const rows = board([
      quote({ id: "old", mandiId: "near", modalPrice: 20, quotedOn: new Date("2026-11-01T00:00:00.000Z") }),
      quote({ id: "new", mandiId: "near", modalPrice: 36, quotedOn: new Date("2026-11-28T00:00:00.000Z") }),
      quote({ id: "future", mandiId: "near", modalPrice: 99, quotedOn: new Date("2026-11-29T00:00:00.000Z") }),
      quote({ id: "tie-a", mandiId: "tie", quotedOn: new Date("2026-11-20T00:00:00.000Z") }),
      quote({ id: "tie-b", mandiId: "tie", modalPrice: 10, quotedOn: new Date("2026-11-20T00:00:00.000Z") }),
    ], 10);
    expect(rows.map((row) => row.id).sort()).toEqual(["new", "tie-a"]);
    expect(rows.find((row) => row.id === "new")?.modalPrice).toBe(36);
  });

  it("filters on the raw distance, then sorts nearest first", () => {
    const degree = 111.19492664455873;
    const rows = board(
      [
        quote({ id: "here", mandiId: "here", mandiName: "Here", latitude: 20, longitude: 73.79 }),
        quote({ id: "mid", mandiId: "mid", mandiName: "Mid", latitude: 21, longitude: 73.79 }),
        quote({ id: "far", mandiId: "far", mandiName: "Far", latitude: 23, longitude: 73.79 }),
      ],
      200,
    );
    expect(rows.map((row) => row.id)).toEqual(["here", "mid"]);
    expect(rows[0]?.distanceKm).toBe(0);
    expect(rows[1]?.distanceKm).toBeCloseTo(degree, 0);
    expect(board([quote({ id: "mid", mandiId: "mid", latitude: 21, longitude: 73.79 })], 50)).toEqual([]);
  });

  it("nets kg, quintal, and tonne quotes and shows a loss", () => {
    const rows = board(
      [
        quote({ id: "kg", mandiId: "kg", mandiName: "Kg", modalPrice: 34, unit: "kg" }),
        quote({
          id: "q",
          mandiId: "q",
          mandiName: "Quintal",
          latitude: 20.09,
          modalPrice: 100,
          unit: "quintal",
        }),
        quote({ id: "t", mandiId: "t", mandiName: "Tonne", modalPrice: 5000, unit: "tonne" }),
      ],
      50,
      2,
    );
    const kg = rows.find((row) => row.id === "kg");
    expect(kg?.modalPerQuintal).toBe(3400);
    expect(kg?.netPerQuintal).toBe(3400);
    expect(rows.find((row) => row.id === "t")?.netPerQuintal).toBe(500);
    const far = board(
      [quote({ id: "loss", mandiId: "loss", latitude: 21, modalPrice: 10, unit: "kg" })],
      200,
      20,
    );
    expect(far[0]!.netPerQuintal).toBeLessThan(0);
  });
});

type StoredMandi = { id: string; name: string; district: string; state: string; latitude: number; longitude: number };
type StoredQuote = {
  id: string;
  mandiId: string;
  productId: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  unit: string;
  quotedOn: Date;
};

function memoryStore() {
  const products = [{ id: "onion-id", slug: "onion" }];
  const mandis: StoredMandi[] = [];
  const quotes: StoredQuote[] = [];
  let finds = 0;
  const prisma = {
    product: {
      findMany: async ({ where }: { where: { slug: { in: string[] } } }) => {
        finds += 1;
        return products.filter((product) => where.slug.in.includes(product.slug));
      },
      findUnique: async ({ where }: { where: { id: string } }) => products.find((product) => product.id === where.id) ?? null,
    },
    mandi: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { name_district_state: { name: string; district: string; state: string } };
        create: StoredMandi;
        update: { latitude: number; longitude: number };
      }) => {
        const key = where.name_district_state;
        const existing = mandis.find(
          (mandi) => mandi.name === key.name && mandi.district === key.district && mandi.state === key.state,
        );
        if (existing) {
          existing.latitude = update.latitude;
          existing.longitude = update.longitude;
          return existing;
        }
        const created = { ...create, id: `m${mandis.length + 1}` };
        mandis.push(created);
        return created;
      },
    },
    mandiQuote: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { mandiId_productId_quotedOn: { mandiId: string; productId: string; quotedOn: Date } };
        create: StoredQuote;
        update: { minPrice: number; modalPrice: number; maxPrice: number; unit: string };
      }) => {
        const key = where.mandiId_productId_quotedOn;
        const existing = quotes.find(
          (quote) =>
            quote.mandiId === key.mandiId &&
            quote.productId === key.productId &&
            quote.quotedOn.getTime() === key.quotedOn.getTime(),
        );
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        const created = { ...create, id: `q${quotes.length + 1}` };
        quotes.push(created);
        return created;
      },
      findMany: async () =>
        quotes.map((quote) => ({
          ...quote,
          mandi: mandis.find((mandi) => mandi.id === quote.mandiId),
        })),
    },
  };
  return { prisma: prisma as unknown as PrismaClient, mandis, quotes, finds: () => finds };
}

describe("importMandiCsv", () => {
  it("writes known crops, skips unknown ones, and updates a repeat quote", async () => {
    const store = memoryStore();
    const first = await importMandiCsv(
      store.prisma,
      [header, csvRow(), csvRow({ market: "Other", crop: "wheat" })].join("\n"),
    );
    expect(first.imported).toBe(1);
    expect(first.errors).toEqual([{ line: 3, message: "Unknown crop wheat" }]);
    expect(store.quotes).toHaveLength(1);

    const again = await importMandiCsv(store.prisma, [header, csvRow({ modal: "36" })].join("\n"));
    expect(again.imported).toBe(1);
    expect(store.mandis).toHaveLength(1);
    expect(store.quotes).toHaveLength(1);
    expect(store.quotes[0]?.modalPrice).toBe(36);
  });

  it("does not touch the database when the header is wrong", async () => {
    const store = memoryStore();
    const result = await importMandiCsv(store.prisma, "nope\nonion");
    expect(result.imported).toBe(0);
    expect(result.errors[0]?.message).toContain("Expected columns");
    expect(store.finds()).toBe(0);
    expect(store.mandis).toHaveLength(0);
  });

  it("returns row errors and imports nothing when every data row fails", async () => {
    const store = memoryStore();
    const result = await importMandiCsv(store.prisma, `${header}\n${csvRow({ unit: "bag" })}`);
    expect(result.imported).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(store.finds()).toBe(0);
  });
});

async function token(role: "farmer" | "standards_body") {
  return signAuthToken({ sub: "user-1", role, phone: "9000000001", name: "Test", orgName: null, state: "Maharashtra" }, "test-secret");
}

describe("mandi routes", () => {
  it("imports a sheet and then lists quotes inside the chosen band", async () => {
    const store = memoryStore();
    const ctx: AppContext = {
      prisma: store.prisma,
      search: { ensureSettings: async () => {}, replaceAll: async () => {}, search: async () => [] },
      config: { jwtSecret: "test-secret", farmerOrigin: "http://localhost:3000", buyerOrigin: "http://localhost:3001", exposeDevOtp: false },
    };
    const app = await buildApp(ctx);
    const standards = { authorization: `Bearer ${await token("standards_body")}` };
    const farmer = { authorization: `Bearer ${await token("farmer")}` };

    const bad = await app.inject({
      method: "POST",
      url: "/mandi-prices/import",
      headers: standards,
      payload: { csv: "bad" },
    });
    expect(bad.statusCode).toBe(400);

    const imported = await app.inject({
      method: "POST",
      url: "/mandi-prices/import",
      headers: standards,
      payload: {
        csv: [header, csvRow({ market: "Nashik APMC", latitude: "20", longitude: "73.79" }), csvRow({ latitude: "21.2", longitude: "73.79", market: "Far" })].join("\n"),
      },
    });
    expect(imported.statusCode).toBe(200);
    expect(imported.json().imported).toBe(2);

    const near = await app.inject({
      method: "GET",
      url: "/mandi-prices?productId=onion-id&district=Nashik&state=Maharashtra&radiusKm=10&freightPerKm=2",
      headers: farmer,
    });
    expect(near.statusCode).toBe(200);
    expect(near.json().quotes.map((row: { mandiName: string }) => row.mandiName)).toEqual(["Nashik APMC"]);

    const wide = await app.inject({
      method: "GET",
      url: "/mandi-prices?productId=onion-id&district=Nashik&state=Maharashtra&radiusKm=200",
      headers: farmer,
    });
    expect(wide.json().quotes.map((row: { mandiName: string }) => row.mandiName)).toEqual(["Nashik APMC", "Far"]);

    const missingCrop = await app.inject({
      method: "GET",
      url: "/mandi-prices?productId=missing&district=Nashik&state=Maharashtra&radiusKm=50",
      headers: farmer,
    });
    expect(missingCrop.statusCode).toBe(404);

    const unknownDistrict = await app.inject({
      method: "GET",
      url: "/mandi-prices?productId=onion-id&district=Satara&state=Maharashtra&radiusKm=50",
      headers: farmer,
    });
    expect(unknownDistrict.statusCode).toBe(400);
    await app.close();
  });
});
