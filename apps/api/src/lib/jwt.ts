import { roles, type Role } from "@farmer/shared";
import { SignJWT, jwtVerify } from "jose";

export type AuthToken = {
  sub: string;
  role: Role;
  phone: string;
  name: string;
  orgName: string | null;
  state: string;
};

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(payload: AuthToken, secret: string): Promise<string> {
  return new SignJWT({
    role: payload.role,
    phone: payload.phone,
    name: payload.name,
    orgName: payload.orgName ?? "",
    state: payload.state,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(key(secret));
}

export async function verifyAuthToken(token: string, secret: string): Promise<AuthToken> {
  const { payload } = await jwtVerify(token, key(secret));
  const role = payload.role;
  if (typeof role !== "string" || !roles.includes(role as Role)) {
    throw new Error("Invalid role");
  }
  if (!payload.sub || typeof payload.phone !== "string" || typeof payload.name !== "string") {
    throw new Error("Invalid token");
  }
  const orgName = typeof payload.orgName === "string" && payload.orgName.length > 0 ? payload.orgName : null;
  const state = typeof payload.state === "string" ? payload.state : "";
  return {
    sub: payload.sub,
    role: role as Role,
    phone: payload.phone,
    name: payload.name,
    orgName,
    state,
  };
}
