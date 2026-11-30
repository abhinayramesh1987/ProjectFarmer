import { loadConfig } from "../src/config.js";
import {
  createDemandSchema,
  createPriceSchema,
  appLocales,
  dateOnly,
  languageForState,
  localeFromPlace,
  messages,
  matchIndianState,
  mandiQuerySchema,
  placeFromGeocode,
  normalizePhone,
  normalizeQuery,
  pickCurrentPrice,
  portalAllows,
  todayIso,
  type PriceCandidate,
} from "@farmer/shared";
import { describe, expect, it } from "vitest";

function price(partial: Partial<PriceCandidate> & Pick<PriceCandidate, "id" | "effectiveFrom">): PriceCandidate {
  return {
    price: 10,
    unit: "kg",
    currency: "INR",
    state: null,
    ...partial,
  };
}

describe("normalizeQuery", () => {
  it("trims, collapses spaces, and lowercases Latin text", () => {
    expect(normalizeQuery("  PyAAZ  ")).toBe("pyaaz");
    expect(normalizeQuery("Onion  Tomato")).toBe("onion tomato");
  });

  it("leaves Devanagari unchanged", () => {
    expect(normalizeQuery("  प्याज  ")).toBe("प्याज");
    expect(normalizeQuery("Onion प्याज")).toBe("onion प्याज");
  });

  it("collapses blank input to an empty string", () => {
    expect(normalizeQuery("   \n  ")).toBe("");
  });
});

describe("normalizePhone", () => {
  it("accepts Indian mobile numbers", () => {
    expect(normalizePhone("9000000001")).toBe("9000000001");
    expect(normalizePhone("+91 90000 00001")).toBe("9000000001");
    expect(normalizePhone("09000000001")).toBe("9000000001");
  });

  it("accepts the edges of the mobile range", () => {
    expect(normalizePhone("6000000000")).toBe("6000000000");
    expect(normalizePhone("9999999999")).toBe("9999999999");
    expect(normalizePhone("919000000001")).toBe("9000000001");
  });

  it("rejects short or invalid numbers", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("5000000000")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("abcdefghij")).toBeNull();
    expect(normalizePhone("90000000010")).toBeNull();
    expect(normalizePhone("910000000001")).toBeNull();
  });
});

describe("portalAllows", () => {
  it("keeps farmers on the farmer portal and buyers on the buyer portal", () => {
    expect(portalAllows("farmer", "farmer")).toBe(true);
    expect(portalAllows("farmer", "retailer")).toBe(false);
    expect(portalAllows("buyer", "farmer")).toBe(false);
    expect(portalAllows("buyer", "standards_body")).toBe(true);
    expect(portalAllows("buyer", "wholesaler")).toBe(true);
    expect(portalAllows("buyer", "retailer")).toBe(true);
  });
});

describe("pickCurrentPrice", () => {
  const now = new Date("2026-11-28T00:00:00.000Z");

  it("uses the latest effective all-India row", () => {
    const chosen = pickCurrentPrice(
      [
        price({ id: "old", price: 26, effectiveFrom: new Date("2026-09-01T00:00:00.000Z") }),
        price({ id: "new", price: 30, effectiveFrom: new Date("2026-11-20T00:00:00.000Z") }),
      ],
      null,
      now,
    );
    expect(chosen?.id).toBe("new");
  });

  it("ignores rows that are not yet effective", () => {
    const chosen = pickCurrentPrice(
      [
        price({ id: "now", price: 30, effectiveFrom: new Date("2026-11-01T00:00:00.000Z") }),
        price({ id: "later", price: 40, effectiveFrom: new Date("2026-12-01T00:00:00.000Z") }),
      ],
      null,
      now,
    );
    expect(chosen?.id).toBe("now");
  });

  it("prefers a state price over a newer all-India price", () => {
    const chosen = pickCurrentPrice(
      [
        price({ id: "india", price: 30, effectiveFrom: new Date("2026-11-27T00:00:00.000Z") }),
        price({
          id: "mh",
          price: 34,
          state: "Maharashtra",
          effectiveFrom: new Date("2026-11-01T00:00:00.000Z"),
        }),
      ],
      "Maharashtra",
      now,
    );
    expect(chosen?.id).toBe("mh");
  });

  it("falls back to all-India when the state has no price", () => {
    const chosen = pickCurrentPrice(
      [price({ id: "india", price: 30, effectiveFrom: new Date("2026-11-01T00:00:00.000Z") })],
      "Delhi",
      now,
    );
    expect(chosen?.id).toBe("india");
  });

  it("returns null when nothing is effective", () => {
    expect(pickCurrentPrice([], null, now)).toBeNull();
    expect(
      pickCurrentPrice([price({ id: "later", effectiveFrom: new Date("2026-12-01T00:00:00.000Z") })], null, now),
    ).toBeNull();
  });

  it("uses another state's price only when all-India is missing", () => {
    const chosen = pickCurrentPrice(
      [
        price({
          id: "mp",
          price: 40,
          state: "Madhya Pradesh",
          effectiveFrom: new Date("2026-11-20T00:00:00.000Z"),
        }),
      ],
      "Maharashtra",
      now,
    );
    expect(chosen?.id).toBe("mp");
  });

  it("keeps all-India when a different state is newer", () => {
    const chosen = pickCurrentPrice(
      [
        price({ id: "india", price: 30, effectiveFrom: new Date("2026-11-01T00:00:00.000Z") }),
        price({
          id: "mp",
          price: 40,
          state: "Madhya Pradesh",
          effectiveFrom: new Date("2026-11-27T00:00:00.000Z"),
        }),
      ],
      "Maharashtra",
      now,
    );
    expect(chosen?.id).toBe("india");
  });
});

describe("dates", () => {
  it("builds the start and end of a UTC day", () => {
    expect(dateOnly("2026-11-28").toISOString()).toBe("2026-11-28T00:00:00.000Z");
    expect(dateOnly("2026-11-28", true).toISOString()).toBe("2026-11-28T23:59:59.999Z");
  });

  it("formats today in UTC", () => {
    expect(todayIso(new Date("2026-11-28T18:30:00.000Z"))).toBe("2026-11-28");
  });
});

const demand = {
  productId: "crop-1",
  quantity: 10,
  unit: "kg" as const,
  neededBy: "2026-12-12",
  deliveryDistrict: "Pune",
  deliveryState: "Maharashtra" as const,
};

describe("createDemandSchema", () => {
  it("accepts a requirement without the optional trade fields", () => {
    expect(createDemandSchema.parse(demand)).toMatchObject(demand);
  });

  it("trims variety and drops blank text", () => {
    expect(createDemandSchema.parse({ ...demand, variety: "  Red  ", note: "  " })).toMatchObject({
      variety: "Red",
      note: undefined,
    });
    expect(createDemandSchema.parse({ ...demand, variety: "" }).variety).toBeUndefined();
  });

  it("accepts grades A, B, and C and a positive offered price", () => {
    for (const grade of ["A", "B", "C"] as const) {
      expect(createDemandSchema.parse({ ...demand, grade, offeredPrice: 32 }).grade).toBe(grade);
    }
  });

  it("rejects a bad grade, a non-positive price, and an empty crop", () => {
    expect(createDemandSchema.safeParse({ ...demand, grade: "D" }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, grade: "a" }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, offeredPrice: 0 }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, offeredPrice: -5 }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, quantity: 0 }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, productId: "" }).success).toBe(false);
    expect(createDemandSchema.safeParse({ ...demand, variety: "x".repeat(81) }).success).toBe(false);
  });
});

describe("createPriceSchema", () => {
  it("requires a positive price and a real date", () => {
    expect(
      createPriceSchema.safeParse({
        productId: "crop-1",
        price: 34,
        unit: "kg",
        state: null,
        effectiveFrom: "2026-11-28",
      }).success,
    ).toBe(true);
    expect(
      createPriceSchema.safeParse({
        productId: "crop-1",
        price: 0,
        unit: "kg",
        state: "Maharashtra",
        effectiveFrom: "2026-11-28",
      }).success,
    ).toBe(false);
    expect(
      createPriceSchema.safeParse({
        productId: "crop-1",
        price: 34,
        unit: "kg",
        state: "Maharashtra",
        effectiveFrom: "28-11-2026",
      }).success,
    ).toBe(false);
  });
});

describe("mandiQuerySchema", () => {
  const query = { productId: "crop-1", district: "Nashik", state: "Maharashtra", radiusKm: "50" };

  it("accepts the three distance bands and defaults freight to zero", () => {
    expect(mandiQuerySchema.parse(query)).toMatchObject({ radiusKm: 50, freightPerKm: 0 });
    expect(mandiQuerySchema.parse({ ...query, radiusKm: "10", freightPerKm: "" }).freightPerKm).toBe(0);
    expect(mandiQuerySchema.parse({ ...query, radiusKm: "200", freightPerKm: "2.50" }).freightPerKm).toBe(2.5);
  });

  it("rejects other distances and bad freight", () => {
    expect(mandiQuerySchema.safeParse({ ...query, radiusKm: "15" }).success).toBe(false);
    expect(mandiQuerySchema.safeParse({ ...query, radiusKm: "10.0" }).success).toBe(false);
    expect(mandiQuerySchema.safeParse({ ...query, freightPerKm: "-1" }).success).toBe(false);
    expect(mandiQuerySchema.safeParse({ ...query, freightPerKm: "2.555" }).success).toBe(false);
    expect(mandiQuerySchema.safeParse({ ...query, freightPerKm: "10001" }).success).toBe(false);
    expect(mandiQuerySchema.safeParse({ ...query, state: "Maharastra" }).success).toBe(false);
  });
});

describe("placeFromGeocode", () => {
  it("reads an Indian district and state from a reverse-geocode body", () => {
    expect(
      placeFromGeocode({
        countryCode: "IN",
        principalSubdivision: "Maharashtra",
        city: "Nashik",
        localityInfo: {
          administrative: [
            { name: "India", adminLevel: 2, description: "country" },
            { name: "Maharashtra", adminLevel: 4, description: "state" },
            { name: "Nashik district", adminLevel: 5, description: "district of Maharashtra, India" },
            { name: "Nashik", adminLevel: 6, description: "city" },
          ],
        },
      }),
    ).toEqual({ district: "Nashik", state: "Maharashtra" });
  });

  it("keeps New Delhi as the district for the Delhi union territory", () => {
    expect(
      placeFromGeocode({
        countryCode: "IN",
        principalSubdivision: "Delhi",
        city: "New Delhi",
        localityInfo: {
          administrative: [{ name: "New Delhi", adminLevel: 5, description: "district of Delhi in India" }],
        },
      }),
    ).toEqual({ district: "New Delhi", state: "Delhi" });
  });

  it("maps older state names and a division label onto the catalog", () => {
    expect(matchIndianState("Orissa")).toBe("Odisha");
    expect(matchIndianState("National Capital Territory of Delhi")).toBe("Delhi");
    expect(
      placeFromGeocode({ region: "Maharashtra State", subregion: "Nashik Division", countryCode: "IN" }),
    ).toEqual({ district: "Nashik", state: "Maharashtra" });
  });

  it("returns nothing outside India", () => {
    expect(placeFromGeocode({ countryCode: "US", region: "California", city: "Cupertino" })).toBeNull();
    expect(placeFromGeocode({ region: "California", city: "Cupertino" })).toBeNull();
  });
});

describe("language for the current state", () => {
  it("uses the language of the state", () => {
    expect(languageForState("Karnataka")).toBe("kn");
    expect(languageForState("Maharashtra")).toBe("mr");
    expect(languageForState("Tamil Nadu")).toBe("ta");
    expect(languageForState("Kerala")).toBe("ml");
    expect(languageForState("West Bengal")).toBe("bn");
    expect(languageForState("Punjab")).toBe("pa");
    expect(languageForState("Gujarat")).toBe("gu");
    expect(languageForState("Odisha")).toBe("or");
    expect(languageForState("Assam")).toBe("as");
    expect(languageForState("Uttar Pradesh")).toBe("hi");
    expect(languageForState("Nagaland")).toBe("en");
    expect(languageForState("Andhra Pradesh")).toBe("te");
    expect(languageForState("Sikkim")).toBe("ne");
    expect(languageForState("Jammu and Kashmir")).toBe("ur");
    expect(languageForState("Goa")).toBe("kok");
    expect(languageForState("Mizoram")).toBe("lus");
    expect(languageForState(null)).toBe("en");
  });

  it("keeps the same phrases in every language", () => {
    const keys = Object.keys(messages.en).sort();
    for (const locale of appLocales) {
      expect(Object.keys(messages[locale]).sort()).toEqual(keys);
    }
  });

  it("drops Hindi when the place does not offer it", () => {
    expect(localeFromPlace("Karnataka", "hi", false)).toEqual({ locale: "kn", offered: ["kn", "en"] });
    expect(localeFromPlace("Karnataka", "en", true)).toEqual({ locale: "en", offered: ["kn", "en"] });
    expect(localeFromPlace("Karnataka", "hi", true)).toEqual({ locale: "kn", offered: ["kn", "en"] });
  });
});

describe("production config", () => {
  const base = {
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://farmer:secret@localhost:5432/farmer",
    JWT_SECRET: "a-real-production-secret",
    MEILI_API_KEY: "a-real-search-key",
  };

  it("starts when the production secrets are set", () => {
    const config = loadConfig(base);
    expect(config.exposeDevOtp).toBe(false);
    expect(config.devOtp).toBeUndefined();
  });

  it("refuses the development signing secret", () => {
    expect(() => loadConfig({ ...base, JWT_SECRET: "dev-secret-change-me" })).toThrow(/JWT_SECRET/);
  });

  it("refuses a fixed sign-in code", () => {
    expect(() => loadConfig({ ...base, DEV_OTP: "123456" })).toThrow(/DEV_OTP/);
  });
});
