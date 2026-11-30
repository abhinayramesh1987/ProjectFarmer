"use client";

import { INDIAN_STATES, cropName, stateLabel, units } from "@farmer/shared";
import { useEffect, useState } from "react";
import { ProductPicker } from "@/components/ProductPicker";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatInr } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { PriceRow, Product, Unit } from "@/lib/types";

export default function PricesPage() {
  const { session } = useAuth();
  const { locale, t } = useI18n();
  const canPublish = session?.user.role === "standards_body";
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [visible, setVisible] = useState<PriceRow[]>([]);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState<Unit>("kg");
  const [priceState, setPriceState] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [csv, setCsv] = useState("");
  const [importNote, setImportNote] = useState("");

  function load(nextRegion = region) {
    if (!session) return;
    const params = new URLSearchParams();
    if (nextRegion) params.set("state", nextRegion);
    api<{ prices: PriceRow[] }>(`/prices?${params}`, { token: session.token })
      .then((data) => {
        setRows(data.prices);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load prices"));
  }

  useEffect(() => {
    load();
    // reload when the viewing region changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, region]);

  useEffect(() => {
    if (!session) return;
    const handle = setTimeout(() => {
      const query = q.trim();
      if (!query) {
        setVisible(rows);
        return;
      }
      api<{ results: Product[] }>(`/products/search?q=${encodeURIComponent(query)}`, { token: session.token })
        .then((data) => {
          const byId = new Map(rows.map((row) => [row.product.id, row]));
          setVisible(data.results.map((item) => byId.get(item.id)).filter((row): row is PriceRow => Boolean(row)));
        })
        .catch(() => setVisible([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [q, rows, session]);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!session || !product) return;
    setBusy(true);
    setError("");
    try {
      await api("/prices", {
        token: session.token,
        body: {
          productId: product.id,
          price: Number(price),
          unit,
          state: priceState || null,
          effectiveFrom,
        },
      });
      setProduct(null);
      setPrice("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not publish");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Reference prices</h1>
      <p className="lede">The latest effective price is what farmers see. A state price overrides all-India for that state.</p>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      {canPublish && session ? (
        <form className="card stack" onSubmit={publish} data-testid="price-form">
          <h2>Publish a price</h2>
          <ProductPicker
            token={session.token}
            selected={product}
            onSelect={(next) => {
              setProduct(next);
              if (next) setUnit(next.defaultUnit);
            }}
          />
          <div className="split">
            <label className="field">
              <span>Price (INR)</span>
              <input data-testid="price-amount" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} required />
            </label>
            <label className="field">
              <span>Unit</span>
              <select value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
                {units.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Region</span>
              <select value={priceState} onChange={(event) => setPriceState(event.target.value)}>
                <option value="">{t("allIndia")}</option>
                {INDIAN_STATES.map((item) => <option key={item} value={item}>{stateLabel(locale, item)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Effective from</span>
              <input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required />
            </label>
          </div>
          <button className="btn" type="submit" disabled={busy || !product}>Publish</button>
        </form>
      ) : null}
      {canPublish && session ? (
        <form
          className="card stack"
          data-testid="mandi-import"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            setImportNote("");
            api<{ imported: number; errors: { line: number; message: string }[] }>("/mandi-prices/import", {
              token: session.token,
              body: { csv },
            })
              .then((result) => {
                const skipped = result.errors.length ? ` ${result.errors.length} row${result.errors.length === 1 ? "" : "s"} skipped.` : "";
                setImportNote(`Imported ${result.imported}.${skipped}`);
              })
              .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not import mandi prices"))
              .finally(() => setBusy(false));
          }}
        >
          <h2>Import mandi prices</h2>
          <p className="muted">Columns: market, district, state, latitude, longitude, crop, unit, min, modal, max, quotedOn. Crop is the catalog slug, such as onion.</p>
          <label className="field">
            <span>CSV</span>
            <textarea data-testid="mandi-csv" value={csv} onChange={(event) => setCsv(event.target.value)} rows={6} />
          </label>
          <button className="btn" type="submit" disabled={busy || !csv.trim()}>Import</button>
          {importNote ? <p data-testid="mandi-import-result">{importNote}</p> : null}
        </form>
      ) : (
        <p className="muted">You can read prices. Only the standards body can publish them.</p>
      )}
      <div className="filters" style={{ marginTop: 18 }}>
        <label className="field grow">
          <span>Find a crop</span>
          <input data-testid="price-search" value={q} placeholder="pyaaz, प्याज, onion" onChange={(event) => setQ(event.target.value)} />
        </label>
        <label className="field">
          <span>Show prices for</span>
          <select data-testid="price-region" value={region} onChange={(event) => setRegion(event.target.value)}>
            <option value="">{t("allIndia")}</option>
            {INDIAN_STATES.map((item) => <option key={item} value={item}>{stateLabel(locale, item)}</option>)}
          </select>
        </label>
      </div>
      <div data-testid="price-list">
        {visible.map((row) => (
          <div className="price-line" key={row.product.id} data-testid="price-row">
            <div>
              <strong>{cropName(locale, row.product)}</strong>
            </div>
            <div>{row.current ? formatInr(row.current.price) : "—"}</div>
            <div>{row.current ? `/ ${row.current.unit}` : ""}</div>
            <div className="muted">
              {row.current ? `${row.current.state ? stateLabel(locale, row.current.state) : t("allIndia")} · ${formatDate(row.current.effectiveFrom)}` : t("noPrice")}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
