"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cropName, stateLabel, unitLabel, userMessage } from "@farmer/shared";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatInr, formatQty } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand, DemandStatus } from "@/lib/types";

export default function DemandsPage() {
  const { session } = useAuth();
  const { locale, t } = useI18n();
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";
  const [scope, setScope] = useState<"mine" | "all">(canPost ? "mine" : "all");
  const [demands, setDemands] = useState<Demand[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) return;
    const params = new URLSearchParams();
    if (canPost && scope === "mine") params.set("scope", "mine");
    if (!(canPost && scope === "mine")) params.set("status", "open");
    api<{ demands: Demand[] }>(`/demands?${params}`, { token: session.token })
      .then((data) => {
        setDemands(data.demands);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load requirements"));
  }, [session, scope, canPost]);

  async function update(id: string, status: DemandStatus) {
    if (!session) return;
    const result = await api<{ demand: Demand }>(`/demands/${id}`, {
      method: "PATCH",
      token: session.token,
      body: { status },
    });
    setDemands((current) => current.map((demand) => (demand.id === id ? result.demand : demand)));
  }

  return (
    <>
      <h1>Demands</h1>
      <p className="lede">Open requirements are visible to farmers, soonest date first.</p>
      <div className="actions">
        {canPost ? (
          <>
            <button className="btn ghost" type="button" aria-pressed={scope === "mine"} onClick={() => setScope("mine")}>Mine</button>
            <button className="btn ghost" type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")}>All open</button>
            <Link className="btn" href="/demands/new">New demand</Link>
          </>
        ) : (
          <p className="muted">Standards accounts read demand. Retailers and wholesalers post it.</p>
        )}
      </div>
      {error ? <p className="banner" role="alert">{userMessage(locale, error)}</p> : null}
      <div className="list" data-testid="buyer-demands">
        {demands.map((demand) => {
          const owns = demand.buyerId === session?.user.id || demand.buyerName === session?.user.orgName;
          return (
            <article className="card" key={demand.id} data-testid="buyer-demand">
              <h2 className="crop">{cropName(locale, demand.product)}</h2>
              <div className="meta">
                <span>{formatQty(demand.quantity)} {unitLabel(demand.unit, locale)}</span>
                <span>{t("neededBy")} {formatDate(demand.neededBy)}</span>
                <span>{demand.deliveryDistrict}, {stateLabel(locale, demand.deliveryState)}</span>
                <span className="badge">{demand.status}</span>
                <span>{demand.buyerName}</span>
                {demand.variety ? <span>{demand.variety}</span> : null}
                {demand.grade ? <span>{t("grade")} {demand.grade}</span> : null}
                {demand.offeredPrice != null ? <span>{formatInr(demand.offeredPrice)} / {unitLabel(demand.unit, locale)}</span> : null}
              </div>
              {demand.note ? <p>{demand.note}</p> : null}
              {canPost && owns && demand.status === "open" ? (
                <div className="actions">
                  <button className="btn" type="button" onClick={() => void update(demand.id, "fulfilled")}>Mark fulfilled</button>
                  <button className="btn ghost" type="button" onClick={() => void update(demand.id, "cancelled")}>Cancel</button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </>
  );
}
