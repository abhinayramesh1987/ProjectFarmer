"use client";

import { INDIAN_STATES, stateLabel, userMessage } from "@farmer/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatDate, formatInr, formatQty, intlTag, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand } from "@/lib/types";

export default function DemandsPage() {
  const { session } = useAuth();
  const { t, locale, role } = useI18n();
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [demands, setDemands] = useState<Demand[]>([]);
  const [error, setError] = useState("");
  const numberLocale = intlTag(locale);

  useEffect(() => {
    if (!session) return;
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ status: "open" });
      if (q.trim()) params.set("q", q.trim());
      if (state) params.set("state", state);
      if (from) params.set("neededByFrom", from);
      if (to) params.set("neededByTo", to);
      api<{ demands: Demand[] }>(`/demands?${params}`, { token: session.token })
        .then((data) => {
          setDemands(data.demands);
          setError("");
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load requirements"));
    }, 220);
    return () => clearTimeout(handle);
  }, [q, state, from, to, session]);

  return (
    <>
      <h1 className="display">{t("boardTitle")}</h1>
      <p className="lede">{t("boardLede")}</p>
      <div className="filters">
        <label className="field grow">
          <span>{t("crop")}</span>
          <input data-testid="demand-search" value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("searchPlaceholder")} />
        </label>
        <label className="field">
          <span>{t("state")}</span>
          <select data-testid="state-filter" value={state} onChange={(event) => setState(event.target.value)}>
            <option value="">{t("allStates")}</option>
            {INDIAN_STATES.map((item) => <option key={item} value={item}>{stateLabel(locale, item)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t("from")}</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="field">
          <span>{t("to")}</span>
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>
      {error ? <p className="banner" role="alert">{userMessage(locale, error)}</p> : null}
      <div className="list" data-testid="demand-board">
        {demands.map((demand) => {
          const name = cropName(locale, demand.product);
          return (
            <article className="card" key={demand.id} data-testid="demand-row">
              <Link href={`/products/${demand.product.id}`}><h2 className="crop">{name}</h2></Link>
              <div className="meta">
                <span>{formatQty(demand.quantity, numberLocale)} {unitLabel(demand.unit, locale)}</span>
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
          );
        })}
      </div>
    </>
  );
}
