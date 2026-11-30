export type Role = "farmer" | "retailer" | "wholesaler" | "standards_body";
export type Unit = "kg" | "quintal" | "tonne" | "piece";
export type DemandStatus = "open" | "fulfilled" | "cancelled";
export type Grade = "A" | "B" | "C";
export type RadiusBand = 10 | 50 | 200;
export type { AppLocale as Locale } from "@farmer/shared";

export type SessionUser = {
  id: string;
  phone: string;
  name: string;
  role: Role;
  orgName: string | null;
  district: string;
  state: string;
};

export type Session = { token: string; user: SessionUser };

export type Price = {
  id: string;
  price: number;
  unit: Unit;
  currency: string;
  state: string | null;
  effectiveFrom: string;
  setByName?: string;
};

export type Product = {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  category: string;
  defaultUnit: Unit;
  aliases: string[];
  localNames: { language: string; label: string }[];
  price: Price | null;
  openDemandCount: number;
};

export type Demand = {
  id: string;
  quantity: number;
  unit: Unit;
  neededBy: string;
  deliveryDistrict: string;
  deliveryState: string;
  note: string | null;
  variety: string | null;
  grade: Grade | null;
  offeredPrice: number | null;
  status: DemandStatus;
  buyerRole: Role;
  buyerName: string;
  buyerId: string;
  product: { id: string; slug: string; nameEn: string; nameHi: string };
  createdAt: string;
};

export type PriceRow = {
  product: {
    id: string;
    slug: string;
    nameEn: string;
    nameHi: string;
    defaultUnit: Unit;
    aliases: string[];
    localNames: { language: string; label: string }[];
  };
  current: Price | null;
};

export type ProductDetail = {
  product: Product;
  demands: Demand[];
  priceHistory: Price[];
};

export type MandiQuote = {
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
