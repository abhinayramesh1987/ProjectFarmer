export type SaleUnit = "kg" | "quintal" | "tonne" | "piece";
export type SaleRole = "retailer" | "wholesaler" | "mandi";
export type SaleWhy = "highest_net" | "closer_for_same_money" | "clears_the_lot";

export type SaleCandidate = {
  id: string;
  kind: "demand" | "mandi";
  buyerRole: SaleRole;
  buyerName: string;
  district: string;
  state: string;
  price: number;
  unit: SaleUnit;
  quantity: number | null;
  distanceKm: number;
  neededBy: string | null;
};

export type SalePick = {
  id: string;
  kind: "demand" | "mandi";
  buyerRole: SaleRole;
  buyerName: string;
  district: string;
  state: string;
  gross: number;
  net: number;
  haul: number;
  unit: "kg" | "piece";
  distanceKm: number;
  quantity: number | null;
  neededBy: string | null;
  why: SaleWhy;
};

/**
 * Extra rupees lost per kilogram per kilometre for food that spoils.
 * Field crops use only the freight rate, so this stays aligned with the mandi board.
 */
const spoilPerKgKm: Record<string, number> = {
  dairy: 0.4,
  fish: 0.2,
  meat: 0.16,
  egg: 0.15,
  poultry: 0.12,
};

const pieceKg = 0.06;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function perBase(price: number, unit: SaleUnit): { amount: number; basis: "kg" | "piece" } {
  if (unit === "piece") return { amount: price, basis: "piece" };
  if (unit === "quintal") return { amount: price / 100, basis: "kg" };
  if (unit === "tonne") return { amount: price / 1000, basis: "kg" };
  return { amount: price, basis: "kg" };
}

function roleRank(role: SaleRole): number {
  if (role === "wholesaler") return 0;
  if (role === "mandi") return 1;
  return 2;
}

/**
 * Pick the sale that leaves the seller the most money.
 * A far buyer has to beat the trip: freight, and spoilage for eggs, fish, meat, birds, and milk.
 * When two sales are within 3 percent, the nearer one wins. At the same distance, the buyer who
 * takes more of the lot wins, then a wholesaler over a shop.
 */
export function bestSale(input: {
  category: string;
  basis: "kg" | "piece";
  candidates: SaleCandidate[];
  freightPerQuintalKm?: number;
}): SalePick | null {
  const freightPerKgKm = (input.freightPerQuintalKm ?? 2) / 100;
  const spoil = spoilPerKgKm[input.category] ?? 0;
  const weight = input.basis === "piece" ? pieceKg : 1;
  const scored = input.candidates.flatMap((candidate) => {
    const money = perBase(candidate.price, candidate.unit);
    if (money.basis !== input.basis) return [];
    const haul = round2(candidate.distanceKm * (freightPerKgKm + spoil) * weight);
    const net = round2(money.amount - haul);
    if (!(net > 0)) return [];
    return [{ candidate, gross: round2(money.amount), net, haul, km: candidate.distanceKm }];
  });
  if (scored.length === 0) return null;

  const bestNet = Math.max(...scored.map((row) => row.net));
  const close = scored.filter((row) => row.net >= bestNet * 0.97 - 0.001);
  close.sort((a, b) => {
    if (Math.abs(a.km - b.km) > 15) return a.km - b.km;
    if (a.net !== b.net) return b.net - a.net;
    const aQty = a.candidate.quantity ?? Number.POSITIVE_INFINITY;
    const bQty = b.candidate.quantity ?? Number.POSITIVE_INFINITY;
    if (aQty !== bQty) return bQty - aQty;
    return roleRank(a.candidate.buyerRole) - roleRank(b.candidate.buyerRole);
  });
  const chosen = close[0];
  if (!chosen) return null;
  const richest = scored.reduce((best, row) => (row.net > best.net ? row : best), scored[0]);
  let why: SaleWhy = "highest_net";
  if (chosen.candidate.id !== richest.candidate.id && chosen.km + 15 < richest.km) why = "closer_for_same_money";
  else if (chosen.candidate.id !== richest.candidate.id) why = "clears_the_lot";

  return {
    id: chosen.candidate.id,
    kind: chosen.candidate.kind,
    buyerRole: chosen.candidate.buyerRole,
    buyerName: chosen.candidate.buyerName,
    district: chosen.candidate.district,
    state: chosen.candidate.state,
    gross: chosen.gross,
    net: chosen.net,
    haul: chosen.haul,
    unit: input.basis,
    distanceKm: round2(chosen.km),
    quantity: chosen.candidate.quantity,
    neededBy: chosen.candidate.neededBy,
    why,
  };
}
