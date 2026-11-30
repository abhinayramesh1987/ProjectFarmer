import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Button, Card, Lede, Muted, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { stateLabel } from "@farmer/shared";
import { cropName, formatDate, formatQty, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Demand } from "@/lib/types";

export default function BuyerHome() {
  const { session } = useAuth();
  const { locale, t } = useI18n();
  const [demands, setDemands] = useState<Demand[]>([]);
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";

  useEffect(() => {
    if (!session) return;
    api<{ demands: Demand[] }>("/demands?status=open", { token: session.token })
      .then((data) => setDemands(data.demands.slice(0, 5)))
      .catch(() => setDemands([]));
  }, [session]);

  if (!session) return null;

  return (
    <Screen>
      <Title>{session.user.orgName || session.user.name}</Title>
      <Lede>
        {session.user.name} · {session.user.district}, {stateLabel(locale, session.user.state)}
      </Lede>
      {canPost ? <Button label="New requirement" onPress={() => router.push("/(buyer)/demand-new")} /> : (
        <Muted>Standards accounts publish prices. Retailers and wholesalers post requirements.</Muted>
      )}
      <Title>Open requirements</Title>
      {demands.length === 0 ? <Muted>No open requirements yet.</Muted> : null}
      {demands.map((demand) => (
        <Card key={demand.id}>
          <Lede>
            {cropName(locale, demand.product)}
          </Lede>
          <Muted>
            {formatQty(demand.quantity, locale)} {unitLabel(demand.unit, locale)} · {t("neededBy")} {formatDate(demand.neededBy, locale)}
          </Muted>
          <Muted>
            {demand.deliveryDistrict}, {stateLabel(locale, demand.deliveryState)}
          </Muted>
        </Card>
      ))}
    </Screen>
  );
}
