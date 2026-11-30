export type Role = "farmer" | "retailer" | "wholesaler" | "standards_body";
export type Unit = "kg" | "quintal" | "tonne" | "piece";
export type DemandStatus = "open" | "fulfilled" | "cancelled";
export type Grade = "A" | "B" | "C";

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

export type Product = {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  category: string;
  defaultUnit: Unit;
  aliases: string[];
  localNames: { language: string; label: string }[];
  price: { price: number; unit: Unit; state: string | null } | null;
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
  current: {
    id: string;
    price: number;
    unit: Unit;
    currency: string;
    state: string | null;
    effectiveFrom: string;
    setByName?: string;
  } | null;
};
