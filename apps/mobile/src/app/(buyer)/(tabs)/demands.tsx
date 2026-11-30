import { stateLabel } from "@farmer/shared";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { Banner, Button, Card, Chip, Lede, Muted, styles, theme, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatDate, formatInr, formatQty, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand, DemandStatus } from "@/lib/types";

export default function BuyerDemands() {
  const { session } = useAuth();
  const { locale, t } = useI18n();
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";
  const [scope, setScope] = useState<"mine" | "all">(canPost ? "mine" : "all");
  const [demands, setDemands] = useState<Demand[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!session) return;
    const params = new URLSearchParams({ status: "open" });
    if (canPost && scope === "mine") params.set("scope", "mine");
    setLoading(true);
    api<{ demands: Demand[] }>(`/demands?${params}`, { token: session.token })
      .then((data) => {
        setDemands(data.demands);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load demands"))
      .finally(() => setLoading(false));
  }, [session, canPost, scope]);

  useEffect(() => {
    load();
  }, [load]);

  async function update(id: string, status: DemandStatus) {
    if (!session) return;
    try {
      await api(`/demands/${id}`, {
        method: "PATCH",
        token: session.token,
        body: { status },
      });
      setDemands((current) => current.filter((demand) => demand.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update");
    }
  }

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={demands}
      keyExtractor={(item) => item.id}
      testID="buyer-demands"
      onRefresh={load}
      refreshing={loading}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <Title>Requirements</Title>
          <Lede>Open requirements are visible to farmers, soonest date first.</Lede>
          {canPost ? (
            <View style={styles.row}>
              <Chip label="Mine" active={scope === "mine"} onPress={() => setScope("mine")} />
              <Chip label="All open" active={scope === "all"} onPress={() => setScope("all")} />
            </View>
          ) : (
            <Muted>Standards accounts read demand. Retailers and wholesalers post it.</Muted>
          )}
          {canPost ? <Button label="New requirement" onPress={() => router.push("/(buyer)/demand-new")} /> : null}
          {error ? <Banner>{error}</Banner> : null}
        </View>
      }
      renderItem={({ item }) => {
        const owns = item.buyerId === session?.user.id || item.buyerName === session?.user.orgName;
        return (
          <Card>
            <Text style={styles.crop}>
              {cropName(locale, item.product)}
            </Text>
            <Muted>
              {formatQty(item.quantity, locale)} {unitLabel(item.unit, locale)}
            </Muted>
            <Muted>{t("neededBy")} {formatDate(item.neededBy, locale)}</Muted>
            <Muted>
              {item.deliveryDistrict}, {stateLabel(locale, item.deliveryState)}
            </Muted>
            <Muted>
              {item.buyerName} · {item.status}
            </Muted>
            {item.variety || item.grade || item.offeredPrice != null ? (
              <Muted>
                {[item.variety, item.grade ? `${t("grade")} ${item.grade}` : null, item.offeredPrice != null ? `${formatInr(item.offeredPrice, locale)} / ${unitLabel(item.unit, locale)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Muted>
            ) : null}
            {item.note ? <Lede>{item.note}</Lede> : null}
            {canPost && owns && item.status === "open" ? (
              <View style={[styles.row, { marginTop: 8 }]}>
                <Button label="Mark fulfilled" onPress={() => void update(item.id, "fulfilled")} />
                <Button label="Cancel" tone="ghost" onPress={() => void update(item.id, "cancelled")} />
              </View>
            ) : null}
          </Card>
        );
      }}
      ListFooterComponent={demands.length === 0 && !loading ? <Muted>No open requirements.</Muted> : undefined}
    />
  );
}
