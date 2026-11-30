import { cropName, intlTag, unitLabel } from "@farmer/shared";
import type { Locale } from "./types";

export { cropName, intlTag, unitLabel };

export function localIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function plusDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localIso(date);
}

export function formatInr(value: number, locale: Locale): string {
  const tag = intlTag(locale);
  try {
    return new Intl.NumberFormat(tag, {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `₹${value.toFixed(2)}`;
  }
}

export function formatQty(value: number, locale: Locale): string {
  const tag = intlTag(locale);
  try {
    return new Intl.NumberFormat(tag, { maximumFractionDigits: 3 }).format(value);
  } catch {
    return String(value);
  }
}

export function formatDate(iso: string, locale: Locale): string {
  const [year, month, day] = iso.split("-").map(Number);
  const tag = intlTag(locale);
  try {
    return new Intl.DateTimeFormat(tag, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
  } catch {
    return iso.slice(0, 10);
  }
}

export function issueMessage(error: { issues: { message: string }[] }, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}
