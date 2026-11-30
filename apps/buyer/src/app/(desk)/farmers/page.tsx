"use client";

import { INDIAN_STATES, cropName, farmScales, hectareLabel, stateLabel, unitLabel, type FarmScale } from "@farmer/shared";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/types";

type FarmerCrop = { productId: string; slug?: string; nameEn: string; nameHi: string; areaHectare: number; estimatedKg: number };
type FarmerRow = {
  id: string;
  name: string;
  district: string;
  state: string;
  areaHectare: number;
  scale: FarmScale | null;
  crops: FarmerCrop[];
};
type Stats = {
  farmers: number;
  withCrops: number;
  withoutCrops: number;
  areaHectare: number;
  estimatedKg: number;
  byScale: Record<FarmScale, number>;
  byCrop: Array<FarmerCrop & { farmers: number }>;
  byDistrict: Array<{ district: string; state: string; farmers: number }>;
};

export default function FarmersPage() {
  const { session } = useAuth();
  const { locale, t } = useI18n();
  const [state, setState] = useState(session?.user.state ?? "");
  const [district, setDistrict] = useState("");
  const [scale, setScale] = useState("");
  const [cropQuery, setCropQuery] = useState("");
  const [cropChoices, setCropChoices] = useState<Product[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [farmers, setFarmers] = useState<FarmerRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session && !state) setState(session.user.state);
  }, [session, state]);

  useEffect(() => {
    if (!session || !cropQuery.trim() || product) {
      setCropChoices([]);
      return;
    }
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ q: cropQuery.trim(), state: state || session.user.state });
      api<{ results: Product[] }>(`/products/search?${params}`, { token: session.token })
        .then((data) => setCropChoices(data.results.slice(0, 6)))
        .catch(() => setCropChoices([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [cropQuery, product, session, state]);

  function query() {
    const params = new URLSearchParams();
    if (state) params.set("state", state);
    if (district.trim()) params.set("district", district.trim());
    if (scale) params.set("scale", scale);
    if (product) params.set("productId", product.id);
    return params;
  }

  async function load(event?: React.FormEvent) {
    event?.preventDefault();
    if (!session) return;
    setError("");
    try {
      const params = query();
      const [people, summary] = await Promise.all([
        api<{ farmers: FarmerRow[] }>(`/farmers?${params}`, { token: session.token }),
        api<Stats>(`/farmers/stats?${params}`, { token: session.token }),
      ]);
      setFarmers(people.farmers);
      setStats(summary);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load farmers");
    }
  }

  useEffect(() => {
    if (session) void load();
    // Load once when the desk opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  if (!session) return null;

  return (
    <div className="stack">
      <h1>Farmers</h1>
      <p className="lede">
        Find farmers by state, district, crop, and land size. Small is under 2 hectares, medium is 2 to 10, and large is 10 hectares or more.
      </p>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      <form className="stack" onSubmit={(event) => void load(event)}>
        <label className="field">
          <span>State</span>
          <select data-testid="farmer-state" value={state} onChange={(event) => setState(event.target.value)}>
            <option value="">All states</option>
            {INDIAN_STATES.map((item) => <option key={item} value={item}>{stateLabel(locale, item)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>District</span>
          <input data-testid="farmer-district" value={district} onChange={(event) => setDistrict(event.target.value)} />
        </label>
        <label className="field">
          <span>Land size</span>
          <select data-testid="farmer-scale" value={scale} onChange={(event) => setScale(event.target.value)}>
            <option value="">Any size</option>
            {farmScales.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Crop</span>
          <input
            data-testid="farmer-crop"
            value={product ? cropName(locale, product) : cropQuery}
            onChange={(event) => {
              setProduct(null);
              setCropQuery(event.target.value);
            }}
          />
        </label>
        {cropChoices.map((item) => (
          <button key={item.id} className="btn ghost" type="button" onClick={() => { setProduct(item); setCropChoices([]); }}>
            {cropName(locale, item)}
          </button>
        ))}
        <button className="btn" type="submit">Show farmers</button>
      </form>
      {stats ? (
        <section className="card" data-testid="farmer-stats">
          <p>
            {stats.farmers} {stats.farmers === 1 ? "farmer" : "farmers"} · {stats.withCrops} with a crop · {stats.withoutCrops} not recorded yet
          </p>
          <p>
            Small {stats.byScale.small} · Medium {stats.byScale.medium} · Large {stats.byScale.large}
          </p>
          <p>{stats.areaHectare} ha · {stats.estimatedKg.toLocaleString("en-IN")} kg estimated</p>
          {stats.byCrop.map((crop) => (
            <p key={crop.productId}>
              {cropName(locale, crop)}: {crop.farmers} {t("farmerPortal").toLowerCase()}, {crop.estimatedKg.toLocaleString("en-IN")} {unitLabel("kg", locale)}
            </p>
          ))}
          {stats.byDistrict.map((place) => (
            <p key={`${place.district}-${place.state}`}>{place.district}, {stateLabel(locale, place.state)}: {place.farmers}</p>
          ))}
        </section>
      ) : null}
      {farmers.map((farmer) => (
        <article key={farmer.id} className="card" data-testid="farmer-row">
          <h2>{farmer.name}</h2>
          <p className="muted">{farmer.district}, {stateLabel(locale, farmer.state)} · {farmer.scale ?? t("crop")} · {farmer.areaHectare} {hectareLabel(locale)}</p>
          {farmer.crops.map((crop) => (
            <p key={crop.productId}>{cropName(locale, crop)} · {crop.areaHectare} {hectareLabel(locale)} · {crop.estimatedKg.toLocaleString("en-IN")} {unitLabel("kg", locale)}</p>
          ))}
        </article>
      ))}
    </div>
  );
}
