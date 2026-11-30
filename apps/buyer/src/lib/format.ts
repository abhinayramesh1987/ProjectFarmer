import type { Role, Unit } from "./types";

export function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatQty(value: number) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(value);
}

export function formatDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1)));
}

export function roleLabel(role: Role) {
  if (role === "retailer") return "Retailer";
  if (role === "wholesaler") return "Wholesaler";
  if (role === "standards_body") return "Standards body";
  return "Farmer";
}

export function unitLabel(unit: Unit) {
  return unit;
}
