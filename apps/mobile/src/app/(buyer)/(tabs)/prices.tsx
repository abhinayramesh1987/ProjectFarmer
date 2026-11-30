import { createPriceSchema, stateLabel, units } from "@farmer/shared";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { ProductPicker, StateField } from "@/components/Pickers";
import { Banner, Button, Chip, Field, Lede, Muted, styles, theme, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatDate, formatInr, issueMessage, localIso, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { PriceRow, Product, Unit } from "@/lib/types";

export default function PricesScreen() {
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
  const [effectiveFrom, setEffectiveFrom] = useState(localIso());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [csv, setCsv] = useState("");
  const [importNote, setImportNote] = useState("");

  function load(nextRegion = region) {
    if (!session) return;
    const params = new URLSearchParams();
    if (nextRegion) params.set("state", nextRegion);
    setLoading(true);
    api<{ prices: PriceRow[] }>(`/prices?${params}`, { token: session.token })
      .then((data) => {
        setRows(data.prices);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load prices"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // region is the viewing filter; load closes over the latest session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, region]);

  useEffect(() => {
    if (!session) return;
    const query = q.trim();
    if (!query) {
      setVisible(rows);
      return;
    }
    const handle = setTimeout(() => {
      api<{ results: Product[] }>(`/products/search?q=${encodeURIComponent(query)}`, { token: session.token })
        .then((data) => {
          const byId = new Map(rows.map((row) => [row.product.id, row]));
          setVisible(data.results.map((item) => byId.get(item.id)).filter((row): row is PriceRow => Boolean(row)));
        })
        .catch(() => setVisible([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [q, rows, session]);

  async function publish() {
    if (!session || !product) {
      setError("Choose a crop from search");
      return;
    }
    const parsed = createPriceSchema.safeParse({
      productId: product.id,
      price: Number(price),
      unit,
      state: priceState || null,
      effectiveFrom,
    });
    if (!parsed.success) {
      setError(issueMessage(parsed.error, "Check the price"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/prices", { token: session.token, body: parsed.data });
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
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={visible}
      keyExtractor={(item) => item.product.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <Title>Reference prices</Title>
          <Lede>The latest effective price is what farmers see. A state price overrides all-India for that state.</Lede>
          {canPublish && session ? (
            <View style={styles.card}>
              <Text style={styles.crop}>Publish a price</Text>
              <ProductPicker
                token={session.token}
                state={session.user.state}
                selected={product}
                onSelect={(next) => {
                  setProduct(next);
                  if (next) setUnit(next.defaultUnit);
                }}
              />
              <Field label="Price (INR)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
              <Muted>Unit</Muted>
              <View style={styles.row}>
                {units.map((item) => (
                  <Chip key={item} label={item} active={unit === item} onPress={() => setUnit(item)} />
                ))}
              </View>
              <StateField label="State" value={priceState} onChange={setPriceState} allLabel="All India" />
              <Field label="Effective from" value={effectiveFrom} onChangeText={setEffectiveFrom} autoCapitalize="none" placeholder="2026-11-28" />
              <Button label="Publish" onPress={() => void publish()} disabled={busy || !product} />
              <Text style={styles.crop}>Import mandi prices</Text>
              <Muted>Columns: market, district, state, latitude, longitude, crop, unit, min, modal, max, quotedOn.</Muted>
              <Field label="CSV" value={csv} onChangeText={setCsv} multiline />
              <Button
                label="Import"
                disabled={busy || !csv.trim()}
                onPress={() => {
                  if (!session) return;
                  setBusy(true);
                  setError("");
                  setImportNote("");
                  api<{ imported: number; errors: { message: string }[] }>("/mandi-prices/import", {
                    token: session.token,
                    body: { csv },
                  })
                    .then((result) => {
                      const skipped = result.errors.length ? ` ${result.errors.length} skipped.` : "";
                      setImportNote(`Imported ${result.imported}.${skipped}`);
                    })
                    .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not import"))
                    .finally(() => setBusy(false));
                }}
              />
              {importNote ? <Muted>{importNote}</Muted> : null}
            </View>
          ) : (
            <Muted>You can read prices. Only the standards body can publish them.</Muted>
          )}
          <Field label={t("search")} value={q} onChangeText={setQ} placeholder={t("searchPlaceholder")} autoCorrect={false} />
          <StateField label={t("state")} value={region} onChange={setRegion} allLabel={t("allIndia")} />
          {error ? <Banner>{error}</Banner> : null}
          {loading ? <ActivityIndicator color={theme.green} /> : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.card, { marginBottom: 10 }]}>
          <Text style={styles.crop}>
            {cropName(locale, item.product)}
          </Text>
          {item.current ? (
            <Text style={styles.meta}>
              {formatInr(item.current.price, locale)} / {unitLabel(item.current.unit, locale)} · {item.current.state ? stateLabel(locale, item.current.state) : t("allIndia")} ·{" "}
              {formatDate(item.current.effectiveFrom, locale)}
            </Text>
          ) : (
            <Muted>{t("noPrice")}</Muted>
          )}
        </View>
      )}
    />
  );
}
