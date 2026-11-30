import { bestSale, distanceKm, placePoint } from "@farmer/shared";
import { describe, expect, it } from "vitest";
import type { SaleCandidate } from "@farmer/shared";

const nashik = placePoint("Nashik", "Maharashtra");
const pune = placePoint("Pune", "Maharashtra");
const indore = placePoint("Indore", "Madhya Pradesh");

function offer(partial: SaleCandidate): SaleCandidate {
  return partial;
}

describe("best sale", () => {
  it("keeps onions at the nearby mandi when that nets more than a city buyer", () => {
    if (!nashik || !pune) throw new Error("missing place");
    const pick = bestSale({
      category: "vegetable",
      basis: "kg",
      candidates: [
        offer({
          id: "mandi",
          kind: "mandi",
          buyerRole: "mandi",
          buyerName: "Nashik APMC",
          district: "Nashik",
          state: "Maharashtra",
          price: 36,
          unit: "kg",
          quantity: null,
          distanceKm: 1.4,
          neededBy: null,
        }),
        offer({
          id: "pune",
          kind: "demand",
          buyerRole: "retailer",
          buyerName: "Priya Traders",
          district: "Pune",
          state: "Maharashtra",
          price: 32,
          unit: "kg",
          quantity: 500,
          distanceKm: distanceKm(nashik, pune),
          neededBy: null,
        }),
      ],
    });
    expect(pick?.buyerName).toBe("Nashik APMC");
    expect(pick?.net).toBeGreaterThan(35);
    expect(pick?.why).toBe("highest_net");
  });

  it("chooses the nearer egg buyer when the far price only looks higher", () => {
    if (!nashik || !pune || !indore) throw new Error("missing place");
    const pick = bestSale({
      category: "egg",
      basis: "piece",
      candidates: [
        offer({
          id: "pune",
          kind: "demand",
          buyerRole: "retailer",
          buyerName: "Priya Traders",
          district: "Pune",
          state: "Maharashtra",
          price: 10.5,
          unit: "piece",
          quantity: 500,
          distanceKm: distanceKm(nashik, pune),
          neededBy: null,
        }),
        offer({
          id: "indore",
          kind: "demand",
          buyerRole: "wholesaler",
          buyerName: "Gupta Wholesale",
          district: "Indore",
          state: "Madhya Pradesh",
          price: 12.7,
          unit: "piece",
          quantity: 2000,
          distanceKm: distanceKm(nashik, indore),
          neededBy: null,
        }),
      ],
    });
    expect(pick?.id).toBe("pune");
    expect(pick?.why).toBe("closer_for_same_money");
  });

  it("does not send milk on a trip that costs more than the price", () => {
    if (!nashik || !pune) throw new Error("missing place");
    const pick = bestSale({
      category: "dairy",
      basis: "kg",
      candidates: [
        offer({
          id: "pune",
          kind: "demand",
          buyerRole: "retailer",
          buyerName: "Priya Traders",
          district: "Pune",
          state: "Maharashtra",
          price: 45,
          unit: "kg",
          quantity: 40,
          distanceKm: distanceKm(nashik, pune),
          neededBy: null,
        }),
      ],
    });
    expect(pick).toBeNull();
  });

  it("sells milk in the same district and keeps the full price", () => {
    if (!nashik || !indore) throw new Error("missing place");
    const pick = bestSale({
      category: "dairy",
      basis: "kg",
      candidates: [
        offer({
          id: "local",
          kind: "demand",
          buyerRole: "wholesaler",
          buyerName: "Local dairy",
          district: "Nashik",
          state: "Maharashtra",
          price: 44,
          unit: "kg",
          quantity: 100,
          distanceKm: 0,
          neededBy: null,
        }),
        offer({
          id: "far",
          kind: "demand",
          buyerRole: "wholesaler",
          buyerName: "Far dairy",
          district: "Indore",
          state: "Madhya Pradesh",
          price: 70,
          unit: "kg",
          quantity: 500,
          distanceKm: distanceKm(nashik, indore),
          neededBy: null,
        }),
      ],
    });
    expect(pick?.id).toBe("local");
    expect(pick?.net).toBe(44);
  });

  it("lets the wholesaler clear the lot when the shop pays the same", () => {
    const pick = bestSale({
      category: "meat",
      basis: "kg",
      candidates: [
        offer({
          id: "shop",
          kind: "demand",
          buyerRole: "retailer",
          buyerName: "Shop",
          district: "Pune",
          state: "Maharashtra",
          price: 250,
          unit: "kg",
          quantity: 10,
          distanceKm: 0,
          neededBy: null,
        }),
        offer({
          id: "lot",
          kind: "demand",
          buyerRole: "wholesaler",
          buyerName: "Wholesale",
          district: "Pune",
          state: "Maharashtra",
          price: 250,
          unit: "kg",
          quantity: 150,
          distanceKm: 0,
          neededBy: null,
        }),
      ],
    });
    expect(pick?.id).toBe("lot");
    expect(pick?.why).toBe("clears_the_lot");
  });
});
