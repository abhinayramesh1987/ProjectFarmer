import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { buildApp, type AppContext } from "../src/app.js";
import { signAuthToken } from "../src/lib/jwt.js";

const secret = "test-secret";

function appFor(prisma: PrismaClient, search: AppContext["search"] = { ensureSettings: async () => {}, replaceAll: async () => {}, search: async () => [] }, exposeDevOtp = false) {
  const ctx: AppContext = {
    prisma,
    search,
    config: {
      jwtSecret: secret,
      farmerOrigin: "http://localhost:3000",
      buyerOrigin: "http://localhost:3001",
      devOtp: "123456",
      exposeDevOtp,
    },
  };
  return buildApp(ctx);
}

async function bearer(role: "farmer" | "retailer" | "wholesaler" | "standards_body", extra?: { sub?: string; orgName?: string | null }) {
  const token = await signAuthToken(
    { sub: extra?.sub ?? "user-1", role, phone: "9000000002", name: "Test", orgName: extra?.orgName ?? "Priya Traders", state: "Maharashtra" },
    secret,
  );
  return { authorization: `Bearer ${token}` };
}

const buyer = {
  id: "user-1",
  role: "retailer" as const,
  orgName: "Priya Traders",
  name: "Priya",
};

const onion = { id: "crop-1", slug: "onion", nameEn: "Onion", nameHi: "प्याज" };

function demandRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "d1",
    quantity: 10,
    unit: "kg",
    neededBy: new Date("2026-12-12T00:00:00.000Z"),
    deliveryDistrict: "Pune",
    deliveryState: "Maharashtra",
    note: "sorted",
    variety: "Red",
    grade: "A",
    offeredPrice: 32,
    status: "open",
    buyerId: "user-1",
    createdAt: new Date("2026-11-28T00:00:00.000Z"),
    buyer,
    product: onion,
    ...overrides,
  };
}

describe("demands", () => {
  it("stores variety, grade, and offered price", async () => {
    let saved: Record<string, unknown> | null = null;
    const prisma = {
      product: { findUnique: async () => onion },
      demand: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          saved = data;
          return demandRow(data);
        },
      },
    } as unknown as PrismaClient;
    const app = await appFor(prisma);
    const res = await app.inject({
      method: "POST",
      url: "/demands",
      headers: await bearer("retailer"),
      payload: {
        productId: "crop-1",
        quantity: 500,
        unit: "kg",
        neededBy: "2026-12-12",
        deliveryDistrict: "Pune",
        deliveryState: "Maharashtra",
        variety: " Red ",
        grade: "A",
        offeredPrice: 32,
        note: "sorted",
      },
    });
    expect(res.statusCode).toBe(201);
    expect(saved).toMatchObject({ variety: "Red", grade: "A", offeredPrice: 32 });
    expect(res.json().demand).toMatchObject({ variety: "Red", grade: "A", offeredPrice: 32 });
    await app.close();
  });

  it("rejects a past date and an unknown crop", async () => {
    let looked = false;
    const prisma = {
      product: {
        findUnique: async () => {
          looked = true;
          return null;
        },
      },
    } as unknown as PrismaClient;
    const app = await appFor(prisma);
    const past = await app.inject({
      method: "POST",
      url: "/demands",
      headers: await bearer("wholesaler"),
      payload: {
        productId: "crop-1",
        quantity: 1,
        unit: "kg",
        neededBy: "2020-01-01",
        deliveryDistrict: "Pune",
        deliveryState: "Maharashtra",
      },
    });
    expect(past.statusCode).toBe(400);
    expect(looked).toBe(false);

    const missing = await app.inject({
      method: "POST",
      url: "/demands",
      headers: await bearer("wholesaler"),
      payload: {
        productId: "missing",
        quantity: 1,
        unit: "kg",
        neededBy: "2026-12-12",
        deliveryDistrict: "Pune",
        deliveryState: "Maharashtra",
      },
    });
    expect(missing.statusCode).toBe(400);
    await app.close();
  });

  it("lists open requirements and lets the owner or the same organisation close one", async () => {
    const open = demandRow();
    const closed = demandRow({ id: "d2", status: "fulfilled" });
    const other = demandRow({
      id: "d3",
      buyerId: "other",
      buyer: { ...buyer, id: "other", orgName: "Other Traders", name: "Other" },
    });
    const rows = new Map([open, closed, other].map((row) => [row.id, row]));
    let where: { status?: string } | null = null;
    const prisma = {
      demand: {
        findMany: async ({ where: next }: { where: { status?: string } }) => {
          where = next;
          return [...rows.values()];
        },
        findUnique: async ({ where: next }: { where: { id: string } }) => rows.get(next.id) ?? null,
        update: async ({ where: next, data }: { where: { id: string }; data: { status: string } }) => {
          const row = rows.get(next.id);
          if (!row) throw new Error("missing");
          const updated = { ...row, status: data.status };
          rows.set(next.id, updated);
          return updated;
        },
      },
    } as unknown as PrismaClient;
    const app = await appFor(prisma);
    const list = await app.inject({ method: "GET", url: "/demands", headers: await bearer("farmer") });
    expect(list.statusCode).toBe(200);
    expect(where).toMatchObject({ status: "open" });

    const missing = await app.inject({
      method: "PATCH",
      url: "/demands/nope",
      headers: await bearer("retailer"),
      payload: { status: "fulfilled" },
    });
    expect(missing.statusCode).toBe(404);

    const forbidden = await app.inject({
      method: "PATCH",
      url: "/demands/d3",
      headers: await bearer("retailer", { orgName: "Priya Traders" }),
      payload: { status: "cancelled" },
    });
    expect(forbidden.statusCode).toBe(403);

    const already = await app.inject({
      method: "PATCH",
      url: "/demands/d2",
      headers: await bearer("retailer"),
      payload: { status: "cancelled" },
    });
    expect(already.statusCode).toBe(400);

    const ok = await app.inject({
      method: "PATCH",
      url: "/demands/d1",
      headers: await bearer("wholesaler", { sub: "colleague", orgName: "Priya Traders" }),
      payload: { status: "fulfilled" },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().demand.status).toBe("fulfilled");
    await app.close();
  });
});

describe("prices and search", () => {
  it("publishes a price for a known crop and rejects an unknown one", async () => {
    const prisma = {
      product: {
        findUnique: async ({ where }: { where: { id: string } }) => (where.id === "crop-1" ? onion : null),
      },
      referencePrice: {
        create: async ({ data }: { data: Record<string, unknown> }) => ({
          id: "p1",
          currency: "INR",
          ...data,
          setBy: { name: "Meera" },
        }),
      },
    } as unknown as PrismaClient;
    const app = await appFor(prisma);
    const headers = await bearer("standards_body");
    const missing = await app.inject({
      method: "POST",
      url: "/prices",
      headers,
      payload: { productId: "missing", price: 34, unit: "kg", state: "Maharashtra", effectiveFrom: "2026-11-28" },
    });
    expect(missing.statusCode).toBe(400);
    const created = await app.inject({
      method: "POST",
      url: "/prices",
      headers,
      payload: { productId: "crop-1", price: 34, unit: "kg", state: null, effectiveFrom: "2026-11-28" },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().price).toMatchObject({ price: 34, state: null, setByName: "Meera" });
    await app.close();
  });

  it("returns an empty search and a 503 when search is down", async () => {
    const quiet = await appFor({} as PrismaClient, {
      ensureSettings: async () => {},
      replaceAll: async () => {},
      search: async () => [],
    });
    const empty = await quiet.inject({
      method: "GET",
      url: "/products/search?q=pyaaz",
      headers: await bearer("farmer"),
    });
    expect(empty.statusCode).toBe(200);
    expect(empty.json()).toEqual({ results: [] });
    await quiet.close();

    const down = await appFor({} as PrismaClient, {
      ensureSettings: async () => {},
      replaceAll: async () => {},
      search: async () => {
        throw new Error("meili down");
      },
    });
    const failed = await down.inject({
      method: "GET",
      url: "/products/search?q=pyaaz",
      headers: await bearer("farmer"),
    });
    expect(failed.statusCode).toBe(503);
    const badCategory = await down.inject({
      method: "GET",
      url: "/products/search?category=nope",
      headers: await bearer("farmer"),
    });
    expect(badCategory.statusCode).toBe(400);
    await down.close();
  });
});

type UserRow = {
  id: string;
  phone: string;
  name: string;
  role: "farmer" | "retailer" | "wholesaler" | "standards_body";
  orgName: string | null;
  district: string;
  state: string;
};

function authDb(seed: UserRow[] = []) {
  const users = new Map(seed.map((user) => [user.phone, user]));
  const otps: { id: string; phone: string; code: string; consumed: boolean; expiresAt: Date; payload: unknown }[] = [];
  let looks = 0;
  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { phone: string } }) => {
        looks += 1;
        return users.get(where.phone) ?? null;
      },
      create: async ({ data }: { data: UserRow }) => {
        const user = { ...data, id: "new-user" };
        users.set(user.phone, user);
        return user;
      },
    },
    otpCode: {
      deleteMany: async () => {
        for (const otp of otps) otp.consumed = true;
      },
      create: async ({ data }: { data: { phone: string; code: string; expiresAt: Date; payload?: unknown } }) => {
        otps.push({ id: `otp-${otps.length + 1}`, consumed: false, payload: data.payload, ...data });
      },
      findFirst: async ({ where }: { where: { phone: string } }) =>
        [...otps].reverse().find((otp) => otp.phone === where.phone && !otp.consumed && otp.expiresAt.getTime() > Date.now()) ??
        null,
      update: async ({ where, data }: { where: { id: string }; data: { consumed: boolean } }) => {
        const otp = otps.find((item) => item.id === where.id);
        if (!otp) throw new Error("missing otp");
        otp.consumed = data.consumed;
        return otp;
      },
    },
  };
  return { prisma: prisma as unknown as PrismaClient, otps, users, looks: () => looks };
}

const farmer: UserRow = {
  id: "farmer-1",
  phone: "9000000001",
  name: "Ramesh",
  role: "farmer",
  orgName: null,
  district: "Nashik",
  state: "Maharashtra",
};

describe("auth", () => {
  it("rejects a bad phone before looking up a user", async () => {
    const db = authDb();
    const app = await appFor(db.prisma, undefined, true);
    const res = await app.inject({ method: "POST", url: "/auth/request-otp", payload: { phone: "12345", portal: "farmer" } });
    expect(res.statusCode).toBe(400);
    expect(db.looks()).toBe(0);
    await app.close();
  });

  it("asks a new number for a profile and refuses the wrong portal or a buyer without an organisation", async () => {
    const db = authDb();
    const app = await appFor(db.prisma, undefined, true);
    const fresh = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: { phone: "9000000099", portal: "farmer" },
    });
    expect(fresh.json()).toEqual({ ok: true, needsProfile: true });
    expect(db.otps).toHaveLength(0);

    const wrongPortal = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: {
        phone: "9000000099",
        portal: "buyer",
        profile: { name: "Ramesh Patil", role: "farmer", district: "Nashik", state: "Maharashtra" },
      },
    });
    expect(wrongPortal.statusCode).toBe(400);

    const noOrg = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: {
        phone: "9000000099",
        portal: "buyer",
        profile: { name: "Priya Shah", role: "retailer", district: "Pune", state: "Maharashtra" },
      },
    });
    expect(noOrg.statusCode).toBe(400);
    expect(db.otps).toHaveLength(0);
    await app.close();
  });

  it("sends the dev code, verifies it once, and creates the account from the profile", async () => {
    const db = authDb();
    const app = await appFor(db.prisma, undefined, true);
    const requested = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: {
        phone: "+91 90000 00099",
        portal: "buyer",
        profile: { name: "Priya Shah", role: "retailer", orgName: "Priya Traders", district: "Pune", state: "Maharashtra" },
      },
    });
    expect(requested.json()).toMatchObject({ ok: true, devCode: "123456" });

    const wrong = await app.inject({
      method: "POST",
      url: "/auth/verify-otp",
      payload: { phone: "9000000099", code: "000000", portal: "buyer" },
    });
    expect(wrong.statusCode).toBe(401);
    expect(db.otps[0]?.consumed).toBe(false);

    const verified = await app.inject({
      method: "POST",
      url: "/auth/verify-otp",
      payload: { phone: "9000000099", code: "123456", portal: "buyer" },
    });
    expect(verified.statusCode).toBe(200);
    expect(verified.json().user).toMatchObject({ role: "retailer", orgName: "Priya Traders", phone: "9000000099" });
    expect(typeof verified.json().token).toBe("string");

    const reused = await app.inject({
      method: "POST",
      url: "/auth/verify-otp",
      payload: { phone: "9000000099", code: "123456", portal: "buyer" },
    });
    expect(reused.statusCode).toBe(401);
    await app.close();
  });

  it("keeps a farmer on the farmer portal", async () => {
    const db = authDb([farmer]);
    const app = await appFor(db.prisma, undefined, true);
    const blocked = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: { phone: "9000000001", portal: "buyer" },
    });
    expect(blocked.statusCode).toBe(403);

    const sent = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: { phone: "9000000001", portal: "farmer" },
    });
    expect(sent.json().devCode).toBe("123456");
    const farmerOnBuyer = await app.inject({
      method: "POST",
      url: "/auth/verify-otp",
      payload: { phone: "9000000001", code: "123456", portal: "buyer" },
    });
    expect(farmerOnBuyer.statusCode).toBe(403);
    const ok = await app.inject({
      method: "POST",
      url: "/auth/verify-otp",
      payload: { phone: "9000000001", code: "123456", portal: "farmer" },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.role).toBe("farmer");
    await app.close();
  });

  it("hides the dev code when it is not exposed", async () => {
    const db = authDb([farmer]);
    const app = await appFor(db.prisma, undefined, false);
    const sent = await app.inject({
      method: "POST",
      url: "/auth/request-otp",
      payload: { phone: "9000000001", portal: "farmer" },
    });
    expect(sent.json()).toEqual({ ok: true });
    expect(db.otps[0]?.code).toMatch(/^\d{6}$/);
    expect(db.otps[0]?.code).not.toBe("123456");
    await app.close();
  });
});
