import {
  normalizePhone,
  portalAllows,
  profileSchema,
  requestOtpSchema,
  verifyOtpSchema,
  type ProfileInput,
} from "@farmer/shared";
import { randomInt, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { requireUser } from "../lib/guards.js";
import { parseBody } from "../lib/http.js";
import { signAuthToken } from "../lib/jwt.js";

function codesMatch(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function publicUser(user: {
  id: string;
  phone: string;
  name: string;
  role: "farmer" | "retailer" | "wholesaler" | "standards_body";
  orgName: string | null;
  district: string;
  state: string;
}) {
  return {
    id: user.id,
    phone: user.phone,
    name: user.name,
    role: user.role,
    orgName: user.orgName,
    district: user.district,
    state: user.state,
  };
}

function portalError(portal: "farmer" | "buyer") {
  return portal === "farmer"
    ? "This number is not a farmer account. Use the buyer app."
    : "This number is a farmer account. Use the farmer app.";
}

export async function authRoutes(app: FastifyInstance, ctx: AppContext) {
  app.post("/auth/request-otp", async (req, reply) => {
    const body = parseBody(requestOtpSchema, req.body, reply);
    if (!body) return;
    const phone = normalizePhone(body.phone);
    if (!phone) return reply.code(400).send({ error: "Enter a valid 10-digit mobile number" });

    const existing = await ctx.prisma.user.findUnique({ where: { phone } });
    if (existing) {
      if (!portalAllows(body.portal, existing.role)) {
        return reply.code(403).send({ error: portalError(body.portal) });
      }
      const code = await issueOtp(ctx, phone, null);
      if (!(await deliverOtp(ctx, phone, code))) {
        return reply.code(503).send({ error: "A text message could not be sent. Try again later." });
      }
      if (ctx.config.exposeDevOtp) app.log.info({ phone, code }, "otp");
      return { ok: true, devCode: ctx.config.exposeDevOtp ? code : undefined };
    }

    if (!body.profile) return { ok: true, needsProfile: true };
    const profile = body.profile;
    if (!portalAllows(body.portal, profile.role)) {
      return reply.code(400).send({ error: "That role cannot sign in here" });
    }
    if (profile.role !== "farmer" && !profile.orgName?.trim()) {
      return reply.code(400).send({ error: "Organisation name is required" });
    }
    const code = await issueOtp(ctx, phone, {
      ...profile,
      orgName: profile.orgName?.trim() || undefined,
    });
    if (!(await deliverOtp(ctx, phone, code))) {
      return reply.code(503).send({ error: "A text message could not be sent. Try again later." });
    }
    if (ctx.config.exposeDevOtp) app.log.info({ phone, code }, "otp");
    return { ok: true, devCode: ctx.config.exposeDevOtp ? code : undefined };
  });

  app.delete("/auth/me", { preHandler: requireUser(ctx) }, async (req) => {
    const userId = req.user.sub;
    const phone = req.user.phone;
    await ctx.prisma.$transaction([
      ctx.prisma.demand.deleteMany({ where: { buyerId: userId } }),
      ctx.prisma.referencePrice.deleteMany({ where: { setById: userId } }),
      ctx.prisma.otpCode.deleteMany({ where: { phone } }),
      ctx.prisma.user.delete({ where: { id: userId } }),
    ]);
    return { ok: true };
  });

  app.post("/auth/verify-otp", async (req, reply) => {
    const body = parseBody(verifyOtpSchema, req.body, reply);
    if (!body) return;
    const phone = normalizePhone(body.phone);
    if (!phone) return reply.code(400).send({ error: "Enter a valid 10-digit mobile number" });

    const otp = await ctx.prisma.otpCode.findFirst({
      where: { phone, consumed: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!otp || !codesMatch(otp.code, body.code)) {
      return reply.code(401).send({ error: "That code is not valid" });
    }

    let user = await ctx.prisma.user.findUnique({ where: { phone } });
    if (user && !portalAllows(body.portal, user.role)) {
      return reply.code(403).send({ error: portalError(body.portal) });
    }
    if (!user) {
      const parsed = profileSchema.safeParse(otp.payload);
      if (!parsed.success) {
        await ctx.prisma.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });
        return reply.code(400).send({ error: "Create your profile first" });
      }
      if (!portalAllows(body.portal, parsed.data.role)) {
        return reply.code(403).send({ error: portalError(body.portal) });
      }
    }

    await ctx.prisma.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });

    if (!user) {
      const parsed = profileSchema.safeParse(otp.payload);
      if (!parsed.success) return reply.code(400).send({ error: "Create your profile first" });
      user = await ctx.prisma.user.create({
        data: {
          phone,
          name: parsed.data.name,
          role: parsed.data.role,
          orgName: parsed.data.role === "farmer" ? null : parsed.data.orgName?.trim() || null,
          district: parsed.data.district,
          state: parsed.data.state,
        },
      });
    }

    const token = await signAuthToken(
      {
        sub: user.id,
        role: user.role,
        phone: user.phone,
        name: user.name,
        orgName: user.orgName,
        state: user.state,
      },
      ctx.config.jwtSecret,
    );
    return { token, user: publicUser(user) };
  });
}

async function issueOtp(ctx: AppContext, phone: string, payload: ProfileInput | null) {
  const code =
    ctx.config.devOtp && ctx.config.exposeDevOtp
      ? ctx.config.devOtp
      : String(randomInt(100000, 1000000));
  await ctx.prisma.otpCode.deleteMany({ where: { phone, consumed: false } });
  await ctx.prisma.otpCode.create({
    data: {
      phone,
      code,
      payload: payload ?? undefined,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  return code;
}

async function deliverOtp(ctx: AppContext, phone: string, code: string) {
  if (ctx.config.exposeDevOtp) return true;
  const url = ctx.config.smsWebhookUrl;
  if (!url) {
    await ctx.prisma.otpCode.deleteMany({ where: { phone, consumed: false } });
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone: `91${phone}`, code }),
    });
    if (!response.ok) throw new Error(String(response.status));
    return true;
  } catch {
    await ctx.prisma.otpCode.deleteMany({ where: { phone, consumed: false } });
    return false;
  }
}
