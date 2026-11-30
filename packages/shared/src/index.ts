import { z } from "zod";

export * from "./farm";
export * from "./locale";
export * from "./messages";
export * from "./sale";
export * from "./speak";

export const roles = ["farmer", "retailer", "wholesaler", "standards_body"] as const;
export const buyerRoles = ["retailer", "wholesaler", "standards_body"] as const;
export const demandRoles = ["retailer", "wholesaler"] as const;
export const units = ["kg", "quintal", "tonne", "piece"] as const;
export const demandStatuses = ["open", "fulfilled", "cancelled"] as const;
export const grades = ["A", "B", "C"] as const;
export const radiusBands = [10, 50, 200] as const;
export const portals = ["farmer", "buyer"] as const;
export const categories = [
  "cereal",
  "pulse",
  "oilseed",
  "vegetable",
  "fruit",
  "spice",
  "cash_crop",
  "plantation",
  "poultry",
  "egg",
  "fish",
  "meat",
  "dairy",
] as const;

export type Role = (typeof roles)[number];
export type Unit = (typeof units)[number];
export type DemandStatus = (typeof demandStatuses)[number];
export type Grade = (typeof grades)[number];
export type RadiusBand = (typeof radiusBands)[number];
export type Portal = (typeof portals)[number];
export type Category = (typeof categories)[number];

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

const stateSchema = z.enum(INDIAN_STATES);

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  role: z.enum(roles),
  orgName: z.string().trim().max(120).optional(),
  district: z.string().trim().min(2, "Enter a district").max(80),
  state: stateSchema,
});

export const requestOtpSchema = z.object({
  phone: z.string().trim().min(10).max(16),
  portal: z.enum(portals),
  profile: profileSchema.optional(),
});

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(10).max(16),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
  portal: z.enum(portals),
});

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

const optionalText = z
  .string()
  .trim()
  .max(80)
  .optional()
  .transform((value) => (value ? value : undefined));

export const createDemandSchema = z.object({
  productId: z.string().min(1, "Choose a crop"),
  quantity: z.number().positive("Enter a quantity").max(1_000_000),
  unit: z.enum(units),
  neededBy: dateField,
  deliveryDistrict: z.string().trim().min(2, "Enter a district").max(80),
  deliveryState: stateSchema,
  note: z.string().trim().max(500).optional().transform((value) => (value ? value : undefined)),
  variety: optionalText,
  grade: z.enum(grades).optional(),
  offeredPrice: z.number().positive("Enter an offered price").max(10_000_000).optional(),
});

export const updateDemandSchema = z.object({
  status: z.enum(["fulfilled", "cancelled"]),
});

export const createPriceSchema = z.object({
  productId: z.string().min(1, "Choose a crop"),
  price: z.number().positive("Enter a price").max(10_000_000),
  unit: z.enum(units),
  state: stateSchema.nullable(),
  effectiveFrom: dateField,
});

export const searchQuerySchema = z.object({
  q: z.string().optional(),
  state: z.string().optional(),
  category: z.enum(categories).optional(),
});

export const demandQuerySchema = z.object({
  q: z.string().optional(),
  state: z.string().optional(),
  status: z.enum(demandStatuses).optional(),
  productId: z.string().optional(),
  neededByFrom: dateField.optional(),
  neededByTo: dateField.optional(),
  scope: z.enum(["mine", "all"]).optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
const freightQuery = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter a freight rate")
  .transform(Number)
  .refine((value) => value <= 10_000, "Freight is too high");

export const mandiQuerySchema = z.object({
  productId: z.string().min(1, "Choose a crop"),
  district: z.string().trim().min(2, "Enter a district").max(80),
  state: stateSchema,
  radiusKm: z.enum(["10", "50", "200"]).transform((value) => Number(value) as RadiusBand),
  freightPerKm: z.preprocess((value) => (value === undefined || value === "" ? "0" : value), freightQuery),
});

export const importMandiSchema = z.object({
  csv: z.string().trim().min(1, "Paste a CSV").max(500_000),
});

export type CreateDemandInput = z.infer<typeof createDemandSchema>;
export type MandiQuery = z.infer<typeof mandiQuerySchema>;
export type ImportMandiInput = z.infer<typeof importMandiSchema>;
export type UpdateDemandInput = z.infer<typeof updateDemandSchema>;
export type CreatePriceInput = z.infer<typeof createPriceSchema>;

export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let ten = digits;
  if (digits.length === 12 && digits.startsWith("91")) ten = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) ten = digits.slice(1);
  else if (digits.length !== 10) return null;
  if (!/^[6-9]\d{9}$/.test(ten)) return null;
  return ten;
}

export function portalAllows(portal: Portal, role: Role): boolean {
  return portal === "farmer" ? role === "farmer" : role !== "farmer";
}

/** Lowercase Latin letters only, so Hindi and other scripts stay intact. */
export function normalizeQuery(input: string): string {
  const trimmed = input.normalize("NFC").trim().replace(/\s+/g, " ");
  return trimmed.replace(/[A-Za-z]+/g, (word) => word.toLowerCase());
}

export type PriceCandidate = {
  id: string;
  price: number;
  unit: Unit;
  currency: string;
  state: string | null;
  effectiveFrom: Date;
};

/**
 * Current reference price:
 * ignore rows that are not yet effective.
 * When a state is requested, a state price wins over all-India.
 * Otherwise the latest all-India row wins, then any latest row.
 */
export function pickCurrentPrice(
  prices: PriceCandidate[],
  state: string | null,
  now = new Date(),
): PriceCandidate | null {
  const effective = prices.filter((price) => price.effectiveFrom.getTime() <= now.getTime());
  if (effective.length === 0) return null;
  const latest = (rows: PriceCandidate[]) =>
    [...rows].sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0] ?? null;
  if (state) {
    const forState = latest(effective.filter((price) => price.state === state));
    if (forState) return forState;
  }
  return latest(effective.filter((price) => price.state == null)) ?? latest(effective);
}

export function dateOnly(isoDate: string, end = false): Date {
  return new Date(end ? `${isoDate}T23:59:59.999Z` : `${isoDate}T00:00:00.000Z`);
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

const EARTH_KM = 6371;

export function distanceKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLat = lat2 - lat1;
  const dLng = toRad(to.longitude - from.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function inRadius(distance: number, band: RadiusBand): boolean {
  return distance <= band;
}

/** Modal (or any quote) expressed as rupees per quintal. */
export function pricePerQuintal(price: number, unit: Unit): number {
  if (unit === "kg") return price * 100;
  if (unit === "tonne") return price / 10;
  if (unit === "piece") return price;
  return price;
}

export function netRealization(modal: number, unit: Unit, distance: number, freightPerKm: number): number {
  return pricePerQuintal(modal, unit) - freightPerKm * distance;
}

const PLACE_POINTS: Record<string, { latitude: number; longitude: number }> = {
  "nashik|maharashtra": { latitude: 19.9975, longitude: 73.7898 },
  "pune|maharashtra": { latitude: 18.5204, longitude: 73.8567 },
  "mumbai|maharashtra": { latitude: 19.076, longitude: 72.8777 },
  "solapur|maharashtra": { latitude: 17.6599, longitude: 75.9064 },
  "ahilyanagar|maharashtra": { latitude: 19.0948, longitude: 74.748 },
  "nagpur|maharashtra": { latitude: 21.1458, longitude: 79.0882 },
  "indore|madhya pradesh": { latitude: 22.7196, longitude: 75.8577 },
  "new delhi|delhi": { latitude: 28.6139, longitude: 77.209 },
};

export function placePoint(district: string, state: string): { latitude: number; longitude: number } | null {
  const key = `${district.trim().toLowerCase()}|${state.trim().toLowerCase()}`;
  return PLACE_POINTS[key] ?? null;
}

const STATE_ALIASES: Record<string, IndianState> = {
  "nct of delhi": "Delhi",
  "national capital territory of delhi": "Delhi",
  orissa: "Odisha",
  pondicherry: "Puducherry",
  uttaranchal: "Uttarakhand",
  "jammu & kashmir": "Jammu and Kashmir",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "andaman and nicobar": "Andaman and Nicobar Islands",
  "andaman & nicobar islands": "Andaman and Nicobar Islands",
};

function tidyPlace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function matchIndianState(value: string | null | undefined): IndianState | null {
  if (!value) return null;
  const cleaned = tidyPlace(value).replace(/\s+state$/i, "");
  const key = cleaned.toLowerCase();
  return INDIAN_STATES.find((state) => state.toLowerCase() === key) ?? STATE_ALIASES[key] ?? null;
}

function cleanDistrict(value: string): string {
  return tidyPlace(value)
    .replace(/\s+(district|division|zila|zilla)$/i, "")
    .replace(/^(district|zila)\s+/i, "")
    .trim();
}

export type GeocodeArea = {
  name?: string | null;
  description?: string | null;
  adminLevel?: number | null;
};

export type GeocodeBody = {
  countryCode?: string | null;
  principalSubdivision?: string | null;
  city?: string | null;
  locality?: string | null;
  region?: string | null;
  subregion?: string | null;
  district?: string | null;
  name?: string | null;
  localityInfo?: { administrative?: GeocodeArea[] | null } | null;
};

export function placeFromGeocode(body: GeocodeBody): { district: string; state: IndianState } | null {
  const country = body.countryCode?.trim();
  if (country && country.toUpperCase() !== "IN") return null;
  const state = matchIndianState(body.principalSubdivision ?? body.region);
  if (!state) return null;
  const areas = body.localityInfo?.administrative ?? [];
  const districtArea =
    areas.find((area) => area.adminLevel === 5 && /district/i.test(`${area.name ?? ""} ${area.description ?? ""}`)) ??
    areas.find((area) => /district/i.test(`${area.name ?? ""} ${area.description ?? ""}`));
  const candidates = [districtArea?.name, body.district, body.subregion, body.city, body.locality, body.name];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const district = cleanDistrict(candidate);
    if (district.length < 2) continue;
    const folded = district.toLowerCase();
    if (folded === state.toLowerCase() || folded === "india") continue;
    return { district, state };
  }
  return null;
}

export async function placeFromCoordinates(
  latitude: number,
  longitude: number,
): Promise<{ district: string; state: IndianState } | null> {
  const url = new URL("https://api-bdc.io/data/reverse-geocode-client");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("localityLanguage", "en");
  const response = await fetch(url);
  if (!response.ok) return null;
  return placeFromGeocode((await response.json()) as GeocodeBody);
}

export type PlaceLookup =
  | { district: string; state: IndianState }
  | { error: "denied" | "unavailable" | "outside" };

export function readBrowserPlace(): Promise<PlaceLookup> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ error: "unavailable" });
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        placeFromCoordinates(position.coords.latitude, position.coords.longitude)
          .then((place) => resolve(place ?? { error: "outside" }))
          .catch(() => resolve({ error: "unavailable" }));
      },
      (err) => resolve({ error: err.code === 1 ? "denied" : "unavailable" }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 0 },
    );
  });
}

export type MandiQuoteInput = {
  id: string;
  mandiId: string;
  mandiName: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  unit: Unit;
  quotedOn: Date;
};

export type MandiQuoteView = {
  id: string;
  mandiName: string;
  district: string;
  state: string;
  distanceKm: number;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  unit: Unit;
  quotedOn: string;
  modalPerQuintal: number;
  freightPerQuintal: number;
  netPerQuintal: number;
};

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Latest quote per mandi on or before `now`.
 * A future quote is ignored.
 * When two quotes share a timestamp, the first one in the list wins.
 */
export function latestMandiQuotes<T extends { mandiId: string; quotedOn: Date }>(quotes: T[], now = new Date()): T[] {
  const chosen = new Map<string, T>();
  for (const quote of quotes) {
    if (quote.quotedOn.getTime() > now.getTime()) continue;
    const current = chosen.get(quote.mandiId);
    if (!current || quote.quotedOn.getTime() > current.quotedOn.getTime()) chosen.set(quote.mandiId, quote);
  }
  return [...chosen.values()];
}

export function buildMandiBoard(input: {
  quotes: MandiQuoteInput[];
  origin: { latitude: number; longitude: number };
  radiusKm: RadiusBand;
  freightPerKm: number;
  now?: Date;
}): MandiQuoteView[] {
  const now = input.now ?? new Date();
  const views: Array<MandiQuoteView & { rawDistance: number }> = [];
  for (const quote of latestMandiQuotes(input.quotes, now)) {
    const rawDistance = distanceKm(input.origin, { latitude: quote.latitude, longitude: quote.longitude });
    if (!inRadius(rawDistance, input.radiusKm)) continue;
    const modalPerQuintal = pricePerQuintal(quote.modalPrice, quote.unit);
    const freightPerQuintal = input.freightPerKm * rawDistance;
    views.push({
      id: quote.id,
      mandiName: quote.mandiName,
      district: quote.district,
      state: quote.state,
      distanceKm: roundTo(rawDistance, 1),
      minPrice: quote.minPrice,
      modalPrice: quote.modalPrice,
      maxPrice: quote.maxPrice,
      unit: quote.unit,
      quotedOn: quote.quotedOn.toISOString().slice(0, 10),
      modalPerQuintal: roundTo(modalPerQuintal, 2),
      freightPerQuintal: roundTo(freightPerQuintal, 2),
      netPerQuintal: roundTo(modalPerQuintal - freightPerQuintal, 2),
      rawDistance,
    });
  }
  views.sort((a, b) => a.rawDistance - b.rawDistance || a.mandiName.localeCompare(b.mandiName));
  return views.map(({ rawDistance: _raw, ...view }) => view);
}

const MANDI_HEADER = [
  "market",
  "district",
  "state",
  "latitude",
  "longitude",
  "crop",
  "unit",
  "min",
  "modal",
  "max",
  "quotedon",
] as const;

export type MandiCsvRow = {
  line: number;
  market: string;
  district: string;
  state: IndianState;
  latitude: number;
  longitude: number;
  crop: string;
  unit: Unit;
  min: number;
  modal: number;
  max: number;
  quotedOn: string;
};

export type MandiCsvError = { line: number; message: string };

export function parseMandiCsv(text: string): { rows: MandiCsvRow[]; errors: MandiCsvError[]; headerError: boolean } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const content = lines
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter((item) => item.text.length > 0);
  if (content.length === 0) {
    return { rows: [], errors: [{ line: 1, message: "Expected a header row" }], headerError: true };
  }
  const header = content[0]!.text.split(",").map((cell) => cell.trim().toLowerCase());
  const headerMatches = header.length === MANDI_HEADER.length && header.every((cell, index) => cell === MANDI_HEADER[index]);
  if (!headerMatches) {
    return {
      rows: [],
      headerError: true,
      errors: [
        {
          line: content[0]!.line,
          message: "Expected columns market, district, state, latitude, longitude, crop, unit, min, modal, max, quotedOn",
        },
      ],
    };
  }

  const rows: MandiCsvRow[] = [];
  const errors: MandiCsvError[] = [];
  for (const item of content.slice(1)) {
    const cells = item.text.split(",").map((cell) => cell.trim());
    if (cells.length !== MANDI_HEADER.length) {
      errors.push({ line: item.line, message: "Expected 11 columns" });
      continue;
    }
    const parsed = parseMandiCells(item.line, cells);
    if ("message" in parsed) errors.push({ line: item.line, message: parsed.message });
    else rows.push(parsed);
  }
  return { rows, errors, headerError: false };
}

function parseMandiCells(line: number, cells: string[]): MandiCsvRow | { message: string } {
  const [market, district, state, latitude, longitude, crop, unit, min, modal, max, quotedOn] = cells as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  if (market.length < 2 || market.length > 80) return { message: "Enter a market name" };
  if (district.length < 2 || district.length > 80) return { message: "Enter a district" };
  if (!INDIAN_STATES.includes(state as IndianState)) return { message: "Choose a state" };
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return { message: "Latitude must be between -90 and 90" };
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return { message: "Longitude must be between -180 and 180" };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(crop)) return { message: "Use the crop slug, such as onion" };
  if (!units.includes(unit as Unit)) return { message: "Unit must be kg, quintal, or tonne" };
  const prices = [min, modal, max].map(parseMoney);
  if (prices.some((price) => price === null)) return { message: "Prices must be positive numbers with at most 2 decimals" };
  const [minPrice, modalPrice, maxPrice] = prices as [number, number, number];
  if (minPrice > modalPrice) return { message: "Min cannot exceed modal" };
  if (modalPrice > maxPrice) return { message: "Modal cannot exceed max" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(quotedOn) || new Date(`${quotedOn}T00:00:00.000Z`).toISOString().slice(0, 10) !== quotedOn) {
    return { message: "Choose a date" };
  }
  return {
    line,
    market,
    district,
    state: state as IndianState,
    latitude: lat,
    longitude: lng,
    crop,
    unit: unit as Unit,
    min: minPrice,
    modal: modalPrice,
    max: maxPrice,
    quotedOn,
  };
}

function parseMoney(value: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;
  return amount;
}
