import { pickCurrentPrice, type PriceCandidate, type Unit } from "@farmer/shared";
import type { Demand, LocalName, Product, ReferencePrice, User } from "@prisma/client";

type ProductWith = Product & {
  localNames: LocalName[];
  prices: (ReferencePrice & { setBy?: User })[];
};

type DemandWith = Demand & {
  buyer: User;
  product: Product;
};

function money(value: { toString(): string } | number) {
  return Math.round(Number(value) * 100) / 100;
}

export function toCandidate(price: ReferencePrice): PriceCandidate {
  return {
    id: price.id,
    price: money(price.price),
    unit: price.unit,
    currency: price.currency,
    state: price.state,
    effectiveFrom: price.effectiveFrom,
  };
}

export function presentPrice(price: PriceCandidate & { setByName?: string }) {
  return {
    id: price.id,
    price: price.price,
    unit: price.unit,
    currency: price.currency,
    state: price.state,
    effectiveFrom: price.effectiveFrom.toISOString().slice(0, 10),
    setByName: price.setByName,
  };
}

export function currentPrice(product: ProductWith, state: string | null) {
  const picked = pickCurrentPrice(product.prices.map(toCandidate), state);
  if (!picked) return null;
  const row = product.prices.find((price) => price.id === picked.id);
  return presentPrice({ ...picked, setByName: row?.setBy?.name });
}

export function presentProduct(product: ProductWith, state: string | null, openDemandCount = 0) {
  return {
    id: product.id,
    slug: product.slug,
    nameEn: product.nameEn,
    nameHi: product.nameHi,
    category: product.category,
    defaultUnit: product.defaultUnit as Unit,
    aliases: product.aliases,
    localNames: [...product.localNames]
      .sort((a, b) => a.language.localeCompare(b.language))
      .map((name) => ({ language: name.language, label: name.label })),
    price: currentPrice(product, state),
    openDemandCount,
  };
}

export function presentDemand(demand: DemandWith) {
  return {
    id: demand.id,
    quantity: Number(demand.quantity),
    unit: demand.unit,
    neededBy: demand.neededBy.toISOString().slice(0, 10),
    deliveryDistrict: demand.deliveryDistrict,
    deliveryState: demand.deliveryState,
    note: demand.note,
    variety: demand.variety,
    grade: demand.grade,
    offeredPrice: demand.offeredPrice == null ? null : money(demand.offeredPrice),
    status: demand.status,
    buyerRole: demand.buyer.role,
    buyerName: demand.buyer.orgName || demand.buyer.name,
    buyerId: demand.buyerId,
    product: {
      id: demand.product.id,
      slug: demand.product.slug,
      nameEn: demand.product.nameEn,
      nameHi: demand.product.nameHi,
    },
    createdAt: demand.createdAt.toISOString(),
  };
}
