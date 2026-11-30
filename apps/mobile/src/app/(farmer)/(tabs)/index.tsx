import { categories } from "@farmer/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { SearchField } from "@/components/SearchField";
import { Chip, styles, theme, Title, Lede, Banner } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { stateLabel, userMessage } from "@farmer/shared";
import { cropName, formatInr, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/types";

export default function FarmerSearch() {
  const { session } = useAuth();
  const { locale, t, category } = useI18n();
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [cropCategory, setCropCategory] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handle = setTimeout(() => setSubmitted(q), 250);
    return () => clearTimeout(handle);
  }, [q]);

  useEffect(() => {
    if (!session) return;
    const params = new URLSearchParams();
    if (submitted.trim()) params.set("q", submitted.trim());
    if (cropCategory) params.set("category", cropCategory);
    params.set("state", session.user.state);
    setLoading(true);
    api<{ results: Product[] }>(`/products/search?${params}`, { token: session.token })
      .then((data) => {
        setResults(data.results);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Search failed"))
      .finally(() => setLoading(false));
  }, [submitted, cropCategory, session]);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={results}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      testID="result-list"
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <Title>{t("searchTitle")}</Title>
          <Lede>{t("searchLede")}</Lede>
          <SearchField
            value={q}
            onChangeText={setQ}
            onSubmit={(next) => {
              setQ(next);
              setSubmitted(next);
            }}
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
            <Chip label={t("allCrops")} active={!cropCategory} onPress={() => setCropCategory("")} />
            {categories.map((item) => (
              <Chip key={item} label={category(item)} active={cropCategory === item} onPress={() => setCropCategory(item)} />
            ))}
          </View>
          {error ? <Banner>{userMessage(locale, error)}</Banner> : null}
          {loading ? <ActivityIndicator color={theme.green} /> : null}
          {!loading && results.length === 0 ? <Lede>{t("noResults")}</Lede> : null}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          testID="result-card"
          style={[styles.card, { marginBottom: 10 }]}
          onPress={() => router.push(`/(farmer)/product/${item.id}`)}
        >
          <Text style={styles.crop}>{cropName(locale, item)}</Text>
          <Text style={styles.meta}>{category(item.category)}</Text>
          <Text style={styles.meta} testID="reference-price">
            {item.price
              ? `${formatInr(item.price.price, locale)} / ${unitLabel(item.price.unit, locale)} · ${item.price.state ? stateLabel(locale, item.price.state) : t("allIndia")}`
              : t("noPrice")}
          </Text>
          <Text style={styles.meta}>
            {item.openDemandCount} {t("openRequirements")}
          </Text>
        </Pressable>
      )}
    />
  );
}
