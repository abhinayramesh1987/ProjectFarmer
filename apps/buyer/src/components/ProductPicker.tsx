"use client";

import { cropName } from "@farmer/shared";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/types";

export function ProductPicker({
  token,
  selected,
  onSelect,
}: {
  token: string;
  selected: Product | null;
  onSelect: (product: Product | null) => void;
}) {
  const { locale, t } = useI18n();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (selected) return;
    const handle = setTimeout(() => {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      api<{ results: Product[] }>(`/products/search?${params}`, { token })
        .then((data) => setResults(data.results.slice(0, 8)))
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [q, selected, token]);

  if (selected) {
    return (
      <div className="card split">
        <div>
          <strong>{cropName(locale, selected)}</strong>
        </div>
        <button className="btn ghost" type="button" onClick={() => onSelect(null)}>
          {t("crop")}
        </button>
      </div>
    );
  }

  return (
    <div className="picker">
      <label className="field">
        <span>{t("crop")}</span>
        <input
          data-testid="product-search"
          value={q}
          placeholder={t("searchPlaceholder")}
          onChange={(event) => {
            setQ(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
      </label>
      {open && results.length > 0 ? (
        <ul className="picker-list">
          {results.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(product);
                  setOpen(false);
                  setQ("");
                }}
              >
                {cropName(locale, product)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
