"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { kmLabel, stateLabel, userMessage } from "@farmer/shared";
import { cropName, formatDate, formatInr, formatQty, intlTag, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand, MandiQuote, Price, Product } from "@/lib/types";

const bands = [10, 50, 200] as const;

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const { session } = useAuth();
  const { t, locale, role, category } = useI18n();
  const [product, setProduct] = useState<Product | null>(null);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [history, setHistory] = useState<Price[]>([]);
  const [quotes, setQuotes] = useState<MandiQuote[]>([]);
  const [radius, setRadius] = useState<(typeof bands)[number]>(50);
  const [freight, setFreight] = useState("2");
  const [mandiNote, setMandiNote] = useState("");
  const [error, setError] = useState("");
  const numberLocale = intlTag(locale);

  useEffect(() => {
    if (!session) return;
    const query = new URLSearchParams({ state: session.user.state });
    api<{ product: Product; demands: Demand[]; priceHistory: Price[] }>(`/products/${params.id}?${query}`, {
      token: session.token,
    })
      .then((data) => {
        setProduct(data.product);
        setDemands(data.demands);
        setHistory(data.priceHistory);
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load this crop"));
  }, [params.id, session]);

  useEffect(() => {
    if (!session) return;
    const rate = freight.trim();
    if (rate !== "" && !/^\d+(\.\d{1,2})?$/.test(rate)) return;
    const query = new URLSearchParams({
      productId: params.id,
      district: session.user.district,
      state: session.user.state,
      radiusKm: String(radius),
      freightPerKm: rate || "0",
    });
    const handle = setTimeout(() => {
      api<{ quotes: MandiQuote[] }>(`/mandi-prices?${query}`, { token: session.token })
        .then((data) => {
          setQuotes(data.quotes);
          setMandiNote("");
        })
        .catch((err: unknown) => {
          setQuotes([]);
          setMandiNote(err instanceof ApiError ? err.message : "Could not load mandi prices");
        });
    }, 250);
    return () => clearTimeout(handle);
  }, [params.id, session, radius, freight]);

  if (error) return <p className="banner" role="alert">{userMessage(locale, error)}</p>;
  if (!product) return <p className="muted">{t("loading")}</p>;

  return (
    <div className="stack">
      <Link href="/">{t("back")}</Link>
      <p className="muted">{category(product.category)}</p>
      <h1 className="display">{cropName(locale, product)}</h1>
      <section className="card">
        <p className="label">{t("referencePrice")}</p>
        <p className="price" data-testid="reference-price">
          {product.price
            ? `${formatInr(product.price.price, numberLocale)} / ${unitLabel(product.price.unit, locale)} · ${product.price.state ? stateLabel(locale, product.price.state) : t("allIndia")}`
            : t("noPrice")}
        </p>
      </section>
      <section data-testid="mandi-board">
        <h2>{t("mandis")}</h2>
        <p className="lede">{t("mandiLede")}</p>
        <div className="actions">
          {bands.map((band) => (
            <button
              key={band}
              className="btn ghost"
              type="button"
              aria-pressed={radius === band}
              data-testid={`radius-${band}`}
              onClick={() => setRadius(band)}
            >
              {band} {kmLabel(locale)}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{t("freight")}</span>
          <input data-testid="freight" inputMode="decimal" value={freight} onChange={(event) => setFreight(event.target.value)} />
        </label>
        {mandiNote ? <p className="banner" role="alert">{userMessage(locale, mandiNote)}</p> : null}
        {quotes.length === 0 && !mandiNote ? <p>{t("noMandis")}</p> : null}
        <div className="list">
          {quotes.map((quote) => (
            <article className="card" key={quote.id} data-testid="mandi-row">
              <strong>{quote.mandiName}</strong>
              <div className="meta">
                <span>{quote.district}, {stateLabel(locale, quote.state)}</span>
                <span>{quote.distanceKm} {kmLabel(locale)}</span>
                <span>{t("minimum")} {formatInr(quote.minPrice, numberLocale)}</span>
                <span>{t("modal")} {formatInr(quote.modalPrice, numberLocale)} / {unitLabel(quote.unit, locale)}</span>
                <span>{t("maximum")} {formatInr(quote.maxPrice, numberLocale)}</span>
                <span data-testid="mandi-net">{t("net")} {formatInr(quote.netPerQuintal, numberLocale)}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2>{t("requirements")}</h2>
        {demands.length === 0 ? <p>{t("noneOpen")}</p> : null}
        <div className="list" data-testid="product-demands">
          {demands.map((demand) => (
            <article className="card" key={demand.id}>
              <strong>{formatQty(demand.quantity, numberLocale)} {unitLabel(demand.unit, locale)}</strong>
              <div className="meta">
                <span>{t("neededBy")} {formatDate(demand.neededBy, numberLocale)}</span>
                <span>{role(demand.buyerRole)} · {demand.buyerName}</span>
                <span>{demand.deliveryDistrict}, {stateLabel(locale, demand.deliveryState)}</span>
              </div>
              <div className="meta">
                {demand.variety ? <span>{t("variety")} {demand.variety}</span> : null}
                {demand.grade ? <span>{t("grade")} {demand.grade}</span> : null}
                {demand.offeredPrice != null ? <span>{t("offered")} {formatInr(demand.offeredPrice, numberLocale)} / {unitLabel(demand.unit, locale)}</span> : null}
              </div>
              {demand.note ? <p>{demand.note}</p> : null}
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2>{t("priceHistory")}</h2>
        <ul className="history">
          {history.map((price) => (
            <li key={price.id}>
              <span>{formatInr(price.price, numberLocale)} / {unitLabel(price.unit, locale)} · {price.state ? stateLabel(locale, price.state) : t("allIndia")}</span>
              <span className="muted">{formatDate(price.effectiveFrom, numberLocale)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
