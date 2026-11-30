"use client";

import { categories } from "@farmer/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SearchBox } from "@/components/SearchBox";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { stateLabel, userMessage } from "@farmer/shared";
import { cropName, formatInr, intlTag, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/types";

export default function SearchPage() {
  const { session } = useAuth();
  const { t, locale, category } = useI18n();
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const numberLocale = intlTag(locale);

  useEffect(() => {
    if (!session) return;
    const handle = setTimeout(() => {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (active) params.set("category", active);
      params.set("state", session.user.state);
      setLoading(true);
      api<{ results: Product[] }>(`/products/search?${params}`, { token: session.token })
        .then((data) => {
          setResults(data.results);
          setError("");
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Search failed"))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(handle);
  }, [q, active, session, refresh]);

  return (
    <>
      <h1 className="display">{t("searchTitle")}</h1>
      <p className="lede">{t("searchLede")}</p>
      <SearchBox
        value={q}
        onChange={setQ}
        onSearch={() => setRefresh((value) => value + 1)}
        locale={locale}
        placeholder={t("searchPlaceholder")}
        searchLabel={t("search")}
        micLabel={t("mic")}
        listeningLabel={t("listening")}
        hint={t("voiceHint")}
        unsupported={t("voiceUnsupported")}
      />
      <div className="cats" role="group" aria-label={t("filters")}>
        <button className="btn ghost" type="button" aria-pressed={active === ""} onClick={() => setActive("")}>
          {t("allCrops")}
        </button>
        {categories.map((item) => (
          <button key={item} className="btn ghost" type="button" aria-pressed={active === item} onClick={() => setActive(item)}>
            {category(item)}
          </button>
        ))}
      </div>
      {error ? <p className="banner" role="alert">{userMessage(locale, error)}</p> : null}
      {loading ? <p className="muted">{t("loading")}</p> : null}
      {!loading && q.trim() && results.length === 0 ? <p data-testid="no-results">{t("noResults")}</p> : null}
      <div className="grid" data-testid="result-list">
        {results.map((product) => (
            <Link className="card" key={product.id} href={`/products/${product.id}`} data-testid="result-card">
              <p className="muted">{category(product.category)}</p>
              <h2 className="crop">{cropName(locale, product)}</h2>
              <p className="price">
                {product.price
                  ? `${t("referencePrice")} ${formatInr(product.price.price, numberLocale)} / ${unitLabel(product.price.unit, locale)} · ${product.price.state ? stateLabel(locale, product.price.state) : t("allIndia")}`
                  : t("noPrice")}
              </p>
              <p>{product.openDemandCount} {t("openRequirements")}</p>
            </Link>
        ))}
      </div>
    </>
  );
}
