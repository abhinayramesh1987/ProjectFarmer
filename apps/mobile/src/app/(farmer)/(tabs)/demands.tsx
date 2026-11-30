import { stateLabel, userMessage } from "@farmer/shared";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { StateField } from "@/components/Pickers";
import { Banner, Field, Lede, styles, theme, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatDate, formatInr, formatQty, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand } from "@/lib/types";

export default function FarmerDemands() {
  const { session } = useAuth();
  const { locale, t, role } = useI18n();
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [state, setState] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [demands, setDemands] = useState<Demand[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handle = setTimeout(() => setSubmitted(q), 250);
    return () => clearTimeout(handle);
  }, [q]);

  const load = useCallback(() => {
    if (!session) return;
    const params = new URLSearchParams({ status: "open" });
    if (submitted.trim()) params.set("q", submitted.trim());
    if (state) params.set("state", state);
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) params.set("neededByFrom", from);
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) params.set("neededByTo", to);
    setLoading(true);
    api<{ demands: Demand[] }>(`/demands?${params}`, { token: session.token })
      .then((data) => {
        setDemands(data.demands);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load"))
      .finally(() => setLoading(false));
  }, [session, submitted, state, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={demands}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      testID="demand-board"
      onRefresh={load}
      refreshing={loading}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <Title>{t("boardTitle")}</Title>
          <Lede>{t("boardLede")}</Lede>
          <Field
            label={t("search")}
            testID="demand-search"
            value={q}
            onChangeText={setQ}
            placeholder={t("searchPlaceholder")}
            autoCorrect={false}
          />
          <StateField label={t("state")} value={state} onChange={setState} allLabel={t("allStates")} />
          <Field label={t("from")} value={from} onChangeText={setFrom} placeholder="2026-12-01" autoCapitalize="none" />
          <Field label={t("to")} value={to} onChangeText={setTo} placeholder="2026-12-31" autoCapitalize="none" />
          {error ? <Banner>{userMessage(locale, error)}</Banner> : null}
          {loading ? <ActivityIndicator color={theme.green} /> : null}
          {!loading && demands.length === 0 ? <Lede>{t("noneOpen")}</Lede> : null}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          style={[styles.card, { marginBottom: 10 }]}
          onPress={() => router.push(`/(farmer)/product/${item.product.id}`)}
        >
          <Text style={styles.crop}>
            {cropName(locale, item.product)}
          </Text>
          <Text style={styles.meta}>
            {formatQty(item.quantity, locale)} {unitLabel(item.unit, locale)}
          </Text>
          <Text style={styles.meta}>
            {t("neededBy")} {formatDate(item.neededBy, locale)}
          </Text>
          <Text style={styles.meta}>
            {t("place")}: {item.deliveryDistrict}, {stateLabel(locale, item.deliveryState)}
          </Text>
          <Text style={styles.meta}>
            {t("buyer")}: {item.buyerName} · {role(item.buyerRole)}
          </Text>
          {item.variety || item.grade || item.offeredPrice != null ? (
            <Text style={styles.meta}>
              {[
                item.variety,
                item.grade ? `${t("grade")} ${item.grade}` : null,
                item.offeredPrice != null ? `${formatInr(item.offeredPrice, locale)} / ${unitLabel(item.unit, locale)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          ) : null}
          {item.note ? <Text style={styles.meta}>{item.note}</Text> : null}
        </Pressable>
      )}
    />
  );
}
