import { z } from "zod";

export const farmScales = ["small", "medium", "large"] as const;
export type FarmScale = (typeof farmScales)[number];

export const adviceTopics = ["technique", "tool", "fertilizer", "skill"] as const;
export type AdviceTopic = (typeof adviceTopics)[number];

/** Representative hectares for the three land-size choices. */
export const scaleHectares: Record<FarmScale, number> = {
  small: 1,
  medium: 4,
  large: 12,
};

/**
 * Agriculture Census bands, grouped.
 * Small is under 2 hectares, medium is 2 up to 10, large is 10 hectares and above.
 */
export function holdingScale(hectares: number): FarmScale {
  if (hectares < 2) return "small";
  if (hectares < 10) return "medium";
  return "large";
}

const yieldKgPerHectare: Record<string, number> = {
  onion: 16000,
  tomato: 25000,
  potato: 22000,
  wheat: 3500,
  rice: 4000,
  maize: 3200,
  sugarcane: 75000,
  cotton: 500,
  banana: 30000,
  mango: 10000,
};

const categoryYieldKgPerHectare: Record<string, number> = {
  cereal: 3000,
  pulse: 900,
  oilseed: 1200,
  vegetable: 18000,
  fruit: 12000,
  spice: 2000,
  cash_crop: 2000,
  plantation: 800,
};

/** Planning estimate from area and a regional average yield. A field photo is not an input. */
export function estimateHarvestKg(slug: string, category: string, hectares: number): number {
  const perHectare = yieldKgPerHectare[slug] ?? categoryYieldKgPerHectare[category] ?? 1000;
  return Math.round(perHectare * hectares);
}

export const stockCategories = ["poultry", "egg", "fish", "meat", "dairy"] as const;

export function isStockCategory(category: string): boolean {
  return (stockCategories as readonly string[]).includes(category);
}

/** One-tap quantities. Eggs are counted in pieces. Milk, fish, meat, and birds are kilograms. */
export function quantityChoices(category: string): number[] {
  if (category === "egg") return [30, 100, 300];
  if (category === "dairy") return [10, 40, 100];
  if (isStockCategory(category)) return [10, 50, 200];
  return [];
}

export const suggestedProductSlugs = [
  "onion",
  "tomato",
  "wheat",
  "rice",
  "cow-milk",
  "country-egg",
  "broiler",
  "rohu",
  "crab",
  "pork",
] as const;

export const saveCropSchema = z
  .object({
    productId: z.string().trim().min(1),
    areaHectare: z.number().min(0).max(1000).optional(),
    reportedKg: z.number().positive().max(1_000_000_000).optional(),
  })
  .refine((data) => (data.areaHectare ?? 0) > 0 || (data.reportedKg ?? 0) > 0, {
    message: "Choose a field size or a quantity",
  });

export const farmerQuerySchema = z.object({
  state: z.string().trim().min(2).max(80).optional(),
  district: z.string().trim().min(2).max(80).optional(),
  productId: z.string().trim().min(1).optional(),
  scale: z.enum(farmScales).optional(),
});

export type AdviceCard = {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  topic: AdviceTopic;
  category: string | null;
  scales: FarmScale[];
  states: string[];
};

export function matchAdvice(
  cards: AdviceCard[],
  farmer: { categories: string[]; scale: FarmScale | null; state: string },
): AdviceCard[] {
  const categoriesHeld = new Set(farmer.categories);
  return cards
    .filter((card) => card.states.length === 0 || card.states.includes(farmer.state))
    .filter((card) => farmer.scale === null || card.scales.length === 0 || card.scales.includes(farmer.scale))
    .filter((card) => (farmer.scale === null ? card.scales.length === 0 : true))
    .filter((card) => card.category === null || categoriesHeld.has(card.category))
    .filter((card) => (categoriesHeld.size === 0 ? card.category === null : true))
    .slice()
    .sort((a, b) => specificity(b) - specificity(a));
}

function specificity(card: AdviceCard): number {
  return (card.category ? 4 : 0) + (card.scales.length ? 2 : 0) + (card.states.length ? 1 : 0);
}

export type FarmerCropStat = {
  productId: string;
  slug?: string;
  nameEn: string;
  nameHi: string;
  areaHectare: number;
  estimatedKg: number;
};

export type FarmerStatInput = {
  id: string;
  district: string;
  state: string;
  crops: FarmerCropStat[];
};

export type FarmerSummary = {
  farmers: number;
  withCrops: number;
  withoutCrops: number;
  areaHectare: number;
  estimatedKg: number;
  byScale: Record<FarmScale, number>;
  byCrop: Array<FarmerCropStat & { farmers: number }>;
  byDistrict: Array<{ district: string; state: string; farmers: number }>;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function summarizeFarmers(farmers: FarmerStatInput[]): FarmerSummary {
  const byScale: Record<FarmScale, number> = { small: 0, medium: 0, large: 0 };
  const crops = new Map<string, FarmerCropStat & { farmers: number }>();
  const districts = new Map<string, { district: string; state: string; farmers: number }>();
  let area = 0;
  let estimated = 0;
  let withCrops = 0;

  for (const farmer of farmers) {
    const key = `${farmer.district.toLowerCase()}|${farmer.state}`;
    const district = districts.get(key) ?? { district: farmer.district, state: farmer.state, farmers: 0 };
    district.farmers += 1;
    districts.set(key, district);
    if (farmer.crops.length === 0) continue;
    withCrops += 1;
    const total = farmer.crops.reduce((sum, crop) => sum + crop.areaHectare, 0);
    if (total > 0) byScale[holdingScale(total)] += 1;
    area += total;
    for (const crop of farmer.crops) {
      estimated += crop.estimatedKg;
      const current = crops.get(crop.productId) ?? { ...crop, farmers: 0, areaHectare: 0, estimatedKg: 0 };
      current.farmers += 1;
      current.areaHectare = round2(current.areaHectare + crop.areaHectare);
      current.estimatedKg += crop.estimatedKg;
      crops.set(crop.productId, current);
    }
  }

  return {
    farmers: farmers.length,
    withCrops,
    withoutCrops: farmers.length - withCrops,
    areaHectare: round2(area),
    estimatedKg: estimated,
    byScale,
    byCrop: [...crops.values()].sort((a, b) => b.farmers - a.farmers || a.nameEn.localeCompare(b.nameEn)),
    byDistrict: [...districts.values()].sort((a, b) => b.farmers - a.farmers || a.district.localeCompare(b.district)),
  };
}
