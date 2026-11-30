"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cropName, unitLabel } from "@farmer/shared";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatQty } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand } from "@/lib/types";

export default function HomePage() {
  const { session } = useAuth();
  const { locale, t, role } = useI18n();
  const [demands, setDemands] = useState<Demand[]>([]);
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";

  useEffect(() => {
    if (!session || !canPost) return;
    api<{ demands: Demand[] }>(`/demands?scope=mine`, { token: session.token })
      .then((data) => setDemands(data.demands))
      .catch(() => setDemands([]));
  }, [session, canPost]);

  if (!session) return null;

  return (
    <>
      <h1>{canPost ? "Your requirements" : "Reference prices"}</h1>
      <p className="lede">
        {canPost
          ? "Post the crop, quantity, and the date you need it. Farmers see open requirements with the reference price."
          : "Publish the reference price for a crop. Farmers and buyers see the latest effective rate."}
      </p>
      <div className="actions">
        {canPost ? <Link className="btn" href="/demands/new">Post a requirement</Link> : <Link className="btn" href="/prices">Set a price</Link>}
      </div>
      {canPost ? (
        <div className="list" style={{ marginTop: 18 }}>
          {demands.slice(0, 5).map((demand) => (
            <article className="card" key={demand.id}>
              <h2 className="crop">{cropName(locale, demand.product)}</h2>
              <div className="meta">
                <span>{formatQty(demand.quantity)} {unitLabel(demand.unit, locale)}</span>
                <span>{t("neededBy")} {formatDate(demand.neededBy)}</span>
                <span className="badge">{demand.status}</span>
                <span>{role(demand.buyerRole)}</span>
              </div>
            </article>
          ))}
          {demands.length === 0 ? <p className="muted">No requirements yet.</p> : null}
        </div>
      ) : null}
    </>
  );
}
