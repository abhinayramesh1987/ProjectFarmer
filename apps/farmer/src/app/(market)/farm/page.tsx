"use client";

import {
  adviceText,
  categories,
  estimateHarvestKg,
  hectareLabel,
  isStockCategory,
  quantityChoices,
  scaleHectares,
  stateLabel,
  suggestedProductSlugs,
  userMessage,
  type FarmScale,
} from "@farmer/shared";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatInr, intlTag, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Product, Unit } from "@/lib/types";

type SavedCrop = {
  id: string;
  productId: string;
  nameEn: string;
  nameHi: string;
  slug: string;
  category: string;
  unit: Unit;
  areaHectare: number;
  estimatedKg: number;
};

type Advice = { id: string; slug: string; titleEn: string; titleHi: string; bodyEn: string; bodyHi: string };

type SalePick = {
  kind: "demand" | "mandi";
  buyerName: string;
  district: string;
  state: string;
  gross: number;
  net: number;
  unit: Unit;
  why: "highest_net" | "closer_for_same_money" | "clears_the_lot";
};

const sizes: FarmScale[] = ["small", "medium", "large"];

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

export default function FarmPage() {
  const { session } = useAuth();
  const { locale, t, category } = useI18n();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [group, setGroup] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [scale, setScale] = useState<FarmScale>("small");
  const [hectares, setHectares] = useState(String(scaleHectares.small));
  const [reported, setReported] = useState("");
  const [saved, setSaved] = useState<SavedCrop[]>([]);
  const [sales, setSales] = useState<Record<string, SalePick | null>>({});
  const [advice, setAdvice] = useState<Advice[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const numberLocale = intlTag(locale);

  const load = useCallback(() => {
    if (!session) return;
    const params = new URLSearchParams({ state: session.user.state });
    Promise.all([
      api<{ crops: SavedCrop[] }>("/me/crops", { token: session.token }),
      api<{ advice: Advice[] }>("/advice", { token: session.token }),
      api<{ sales: { productId: string; suggestion: SalePick | null }[] }>("/me/sales", { token: session.token }),
    ])
      .then(async ([crops, tips, saleRows]) => {
        setSaved(crops.crops);
        setAdvice(tips.advice);
        setSales(Object.fromEntries(saleRows.sales.map((row) => [row.productId, row.suggestion])));
        try {
          const products = await api<{ results: Product[] }>(`/products/search?${params}`, { token: session.token });
          setCatalog(products.results);
          setError("");
        } catch (err) {
          setCatalog([]);
          setError(err instanceof ApiError ? err.message : "Search failed");
        }
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load the farm"));
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  const stock = selected ? isStockCategory(selected.category) : false;
  const area = Number(hectares);
  const known = Number(reported);
  const amounts = selected ? quantityChoices(selected.category) : [];
  const preview = selected && !stock && area > 0 ? estimateHarvestKg(selected.slug, selected.category, area) : null;
  const query = q.trim().toLowerCase();
  const suggestions = (query
    ? catalog.filter((product) =>
        [cropName(locale, product), product.nameEn, product.nameHi, product.slug, ...product.aliases].join(" ").toLowerCase().includes(query),
      )
    : group
      ? catalog.filter((product) => product.category === group)
      : catalog.filter((product) => (suggestedProductSlugs as readonly string[]).includes(product.slug))
  ).slice(0, 24);

  function choose(product: Product) {
    setSelected(product);
    setQ("");
    const choices = quantityChoices(product.category);
    setReported(choices.length ? String(choices[0]) : "");
    if (!isStockCategory(product.category)) {
      setScale("small");
      setHectares(String(scaleHectares.small));
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!session || !selected) return;
    const body = stock
      ? { productId: selected.id, reportedKg: known }
      : { productId: selected.id, areaHectare: area, ...(known > 0 ? { reportedKg: known } : {}) };
    if (stock ? !(known > 0) : !(area > 0)) return;
    setBusy(true);
    setError("");
    try {
      await api("/me/crops", { token: session.token, body });
      setSelected(null);
      setQ("");
      setReported("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  function saleText(pick: SalePick) {
    const price = `${formatInr(pick.gross, numberLocale)} / ${unitLabel(pick.unit, locale)}`;
    const net = `${formatInr(pick.net, numberLocale)} / ${unitLabel(pick.unit, locale)}`;
    const sentence = fill(pick.kind === "mandi" ? t("saleMandi") : t("saleBuyer"), {
      buyer: pick.buyerName,
      place: `${pick.district}, ${stateLabel(locale, pick.state)}`,
      price,
      net,
    });
    const why = pick.why === "closer_for_same_money" ? t("saleWhyNear") : pick.why === "clears_the_lot" ? t("saleWhyLot") : t("saleWhyBest");
    return `${sentence} ${why}`;
  }

  if (!session) return null;

  return (
    <div className="stack">
      <h1>{t("myFarm")}</h1>
      <p className="lede">{t("myFarmLede")}</p>
      {error ? <p className="banner" role="alert">{userMessage(locale, error)}</p> : null}
      <div className="cats" role="group" aria-label={t("filters")}>
        <button className="btn ghost" type="button" aria-pressed={group === "" && !query} onClick={() => { setGroup(""); setQ(""); }}>
          {t("oftenSold")}
        </button>
        {categories.map((item) => (
          <button
            key={item}
            className="btn ghost"
            type="button"
            aria-pressed={group === item}
            onClick={() => { setGroup(item); setQ(""); }}
          >
            {category(item)}
          </button>
        ))}
      </div>
      <label className="field">
        <span>{t("crop")}</span>
        <input data-testid="farm-crop" value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("searchPlaceholder")} />
      </label>
      <div className="actions">
        {suggestions.map((product) => {
          const name = cropName(locale, product);
          const price = product.price ? `${formatInr(product.price.price, numberLocale)}/${unitLabel(product.price.unit, locale)}` : "";
          return (
            <button key={product.id} className="btn ghost" type="button" data-testid="suggest-product" onClick={() => choose(product)}>
              {name}{price ? ` · ${price}` : ""}
            </button>
          );
        })}
      </div>
      {selected ? (
        <form className="card stack" onSubmit={(event) => void save(event)}>
          <h2>{cropName(locale, selected)}</h2>
          {stock ? (
            <>
              <p>{t("howMuch")}</p>
              <div className="actions">
                {amounts.map((amount) => (
                  <button
                    key={amount}
                    className="btn ghost"
                    type="button"
                    aria-pressed={reported === String(amount)}
                    onClick={() => setReported(String(amount))}
                  >
                    {amount.toLocaleString(numberLocale)} {unitLabel(selected.defaultUnit, locale)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="actions">
                {sizes.map((item) => (
                  <button
                    key={item}
                    className="btn ghost"
                    type="button"
                    aria-pressed={scale === item}
                    onClick={() => {
                      setScale(item);
                      setHectares(String(scaleHectares[item]));
                    }}
                  >
                    {t(item === "small" ? "smallFarm" : item === "medium" ? "mediumFarm" : "largeFarm")}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>{t("hectares")}</span>
                <input data-testid="hectares" inputMode="decimal" value={hectares} onChange={(event) => setHectares(event.target.value)} />
              </label>
              <label className="field">
                <span>{t("reportedKg")}</span>
                <input inputMode="numeric" value={reported} onChange={(event) => setReported(event.target.value)} />
              </label>
              {preview ? <p>{t("estimated")}: {(known > 0 ? known : preview).toLocaleString(numberLocale)} {unitLabel("kg", locale)}</p> : null}
            </>
          )}
          <button className="btn" type="submit" disabled={busy || (stock ? !(known > 0) : !(area > 0))}>{t("saveCrop")}</button>
        </form>
      ) : null}
      <h2>{t("savedCrops")}</h2>
      {saved.map((crop) => {
        const pick = sales[crop.productId];
        const qty = `${crop.estimatedKg.toLocaleString(numberLocale)} ${unitLabel(crop.unit, locale)}`;
        return (
          <article key={crop.id} className="card" data-testid="saved-crop">
            <strong>{cropName(locale, crop)}</strong>
            <p className="muted">{crop.areaHectare > 0 ? `${crop.areaHectare} ${hectareLabel(locale)} · ${qty}` : qty}</p>
            <p data-testid="best-sale">{pick ? saleText(pick) : isStockCategory(crop.category) ? t("saleNearby") : null}</p>
            <button className="btn ghost" type="button" onClick={() => void api(`/me/crops/${crop.id}`, { method: "DELETE", token: session.token }).then(load)}>
              {t("remove")}
            </button>
          </article>
        );
      })}
      <h2>{t("forYourFarm")}</h2>
      {advice.map((card) => (
        <article key={card.id} className="card" data-testid="advice">
          <h3>{adviceText(locale, card).title}</h3>
          <p>{adviceText(locale, card).body}</p>
        </article>
      ))}
    </div>
  );
}
