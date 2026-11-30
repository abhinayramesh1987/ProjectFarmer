import type { ZodType } from "zod";
import type { FastifyReply } from "fastify";

export function parseBody<T>(schema: ZodType<T>, data: unknown, reply: FastifyReply): T | undefined {
  const result = schema.safeParse(data);
  if (!result.success) {
    reply.code(400).send({ error: result.error.issues[0]?.message ?? "Invalid input" });
    return;
  }
  return result.data;
}

export function queryRecord(query: unknown): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (!query || typeof query !== "object") return out;
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}
