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
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SearchField } from "@/components/SearchField";
import { Banner, Button, Chip, Field, Lede, Screen, styles, Title } from "@/components/ui";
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

export default function MyFarm() {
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
  const [loading, setLoading] = useState(true);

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
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load the farm"))
      .finally(() => setLoading(false));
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
  const suggestions = (
    query
      ? catalog.filter((product) =>
          [product.nameEn, product.nameHi, product.slug, ...product.aliases].join(" ").toLowerCase().includes(query),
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

  async function save() {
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
    const price = `${formatInr(pick.gross, locale)} / ${unitLabel(pick.unit, locale)}`;
    const net = `${formatInr(pick.net, locale)} / ${unitLabel(pick.unit, locale)}`;
    const sentence = fill(pick.kind === "mandi" ? t("saleMandi") : t("saleBuyer"), {
      buyer: pick.buyerName,
      place: `${pick.district}, ${stateLabel(locale, pick.state)}`,
      price,
      net,
    });
    const why = pick.why === "closer_for_same_money" ? t("saleWhyNear") : pick.why === "clears_the_lot" ? t("saleWhyLot") : t("saleWhyBest");
    return `${sentence} ${why}`;
  }

  return (
    <Screen>
      <Title>{t("myFarm")}</Title>
      <Lede>{t("myFarmLede")}</Lede>
      {error ? <Banner>{userMessage(locale, error)}</Banner> : null}
      <View style={styles.row}>
        <Chip label={t("oftenSold")} active={group === "" && !query} onPress={() => { setGroup(""); setQ(""); }} />
        {categories.map((item) => (
          <Chip key={item} label={category(item)} active={group === item} onPress={() => { setGroup(item); setQ(""); }} />
        ))}
      </View>
      <SearchField
        value={q}
        onChangeText={setQ}
        onSubmit={setQ}
        placeholder={t("searchPlaceholder")}
        locale={locale}
        labels={{
          search: t("search"),
          mic: t("mic"),
          listening: t("listening"),
          voiceUnsupported: t("voiceUnsupported"),
          voiceDenied: t("voiceDenied"),
          voiceFailed: t("voiceFailed"),
          voiceHint: t("voiceHint"),
        }}
      />
      <View style={styles.row}>
        {suggestions.map((product) => {
          const name = cropName(locale, product);
          const price = product.price ? ` · ${formatInr(product.price.price, locale)}` : "";
          return <Chip key={product.id} label={`${name}${price}`} active={selected?.id === product.id} onPress={() => choose(product)} />;
        })}
      </View>
      {selected ? (
        <View style={styles.card}>
          <Text style={{ fontSize: 18, fontWeight: "700" }}>{cropName(locale, selected)}</Text>
          {stock ? (
            <>
              <Text style={{ color: "#5e584e" }}>{t("howMuch")}</Text>
              <View style={styles.row}>
                {amounts.map((amount) => (
                  <Chip
                    key={amount}
                    label={`${amount.toLocaleString(intlTag(locale))} ${unitLabel(selected.defaultUnit, locale)}`}
                    active={reported === String(amount)}
                    onPress={() => setReported(String(amount))}
                  />
                ))}
              </View>
            </>
          ) : (
            <>
              <Text style={{ color: "#5e584e" }}>{t("landSize")}</Text>
              <View style={styles.row}>
                {sizes.map((item) => (
                  <Chip
                    key={item}
                    label={t(item === "small" ? "smallFarm" : item === "medium" ? "mediumFarm" : "largeFarm")}
                    active={scale === item}
                    onPress={() => {
                      setScale(item);
                      setHectares(String(scaleHectares[item]));
                    }}
                  />
                ))}
              </View>
              <Field label={t("hectares")} value={hectares} onChangeText={setHectares} keyboardType="decimal-pad" />
              <Field label={t("reportedKg")} value={reported} onChangeText={setReported} keyboardType="number-pad" />
              {preview ? (
                <Text>
                  {t("estimated")}: {(known > 0 ? known : preview).toLocaleString(intlTag(locale))} {unitLabel("kg", locale)}
                </Text>
              ) : null}
            </>
          )}
          <Button label={t("saveCrop")} onPress={() => void save()} disabled={busy || (stock ? !(known > 0) : !(area > 0))} />
        </View>
      ) : null}
      <Title>{t("savedCrops")}</Title>
      {loading ? <ActivityIndicator color="#1d6b45" /> : null}
      {saved.map((crop) => {
        const pick = sales[crop.productId];
        const qty = `${crop.estimatedKg.toLocaleString(intlTag(locale))} ${unitLabel(crop.unit, locale)}`;
        return (
          <View key={crop.id} style={styles.card}>
            <Text style={{ fontSize: 18, fontWeight: "700" }}>{cropName(locale, crop)}</Text>
            <Text style={{ color: "#5e584e" }}>{crop.areaHectare > 0 ? `${crop.areaHectare} ${hectareLabel(locale)} · ${qty}` : qty}</Text>
            {pick ? <Text>{saleText(pick)}</Text> : isStockCategory(crop.category) ? <Text>{t("saleNearby")}</Text> : null}
            <Button label={t("remove")} tone="danger" onPress={() => void api(`/me/crops/${crop.id}`, { method: "DELETE", token: session.token }).then(load)} />
          </View>
        );
      })}
      <Title>{t("forYourFarm")}</Title>
      {advice.map((card) => (
        <View key={card.id} style={styles.card}>
          <Text style={{ fontSize: 17, fontWeight: "700" }}>{adviceText(locale, card).title}</Text>
          <Text style={{ color: "#5e584e", lineHeight: 20 }}>{adviceText(locale, card).body}</Text>
        </View>
      ))}
    </Screen>
  );
}
