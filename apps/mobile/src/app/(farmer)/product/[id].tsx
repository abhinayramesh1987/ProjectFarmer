import { kmLabel, stateLabel, userMessage } from "@farmer/shared";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Banner, Card, Chip, Field, Lede, Muted, Screen, styles, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cropName, formatDate, formatInr, formatQty, unitLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { MandiQuote, ProductDetail, RadiusBand } from "@/lib/types";

const bands: RadiusBand[] = [10, 50, 200];

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { session } = useAuth();
  const { locale, t, category, role } = useI18n();
  const [data, setData] = useState<ProductDetail | null>(null);
  const [error, setError] = useState("");
  const [quotes, setQuotes] = useState<MandiQuote[]>([]);
  const [radius, setRadius] = useState<RadiusBand>(50);
  const [freight, setFreight] = useState("2");
  const [mandiNote, setMandiNote] = useState("");

  useEffect(() => {
    if (!session || !id) return;
    const params = new URLSearchParams({ state: session.user.state });
    api<ProductDetail>(`/products/${id}?${params}`, { token: session.token })
      .then((next) => {
        setData(next);
        setError("");
        navigation.setOptions({ title: cropName(locale, next.product) });
      })
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Could not load this crop"));
  }, [session, id, navigation, locale]);

  useEffect(() => {
    if (!session || !id) return;
    const rate = freight.trim();
    if (rate !== "" && !/^\d+(\.\d{1,2})?$/.test(rate)) return;
    const params = new URLSearchParams({
      productId: id,
      district: session.user.district,
      state: session.user.state,
      radiusKm: String(radius),
      freightPerKm: rate || "0",
    });
    const handle = setTimeout(() => {
      api<{ quotes: MandiQuote[] }>(`/mandi-prices?${params}`, { token: session.token })
        .then((next) => {
          setQuotes(next.quotes);
          setMandiNote("");
        })
        .catch((err: unknown) => {
          setQuotes([]);
          setMandiNote(err instanceof ApiError ? err.message : "Could not load mandi prices");
        });
    }, 250);
    return () => clearTimeout(handle);
  }, [session, id, radius, freight]);

  if (error) {
    return (
      <Screen>
        <Banner>{userMessage(locale, error)}</Banner>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ActivityIndicator color="#1d6b45" />
      </Screen>
    );
  }

  const { product, demands, priceHistory } = data;
  return (
    <Screen>
      <Title>{cropName(locale, product)}</Title>
      <Muted>{category(product.category)}</Muted>
      <Card>
        <Muted>{t("referencePrice")}</Muted>
        <Title>
          {product.price
            ? `${formatInr(product.price.price, locale)} / ${unitLabel(product.price.unit, locale)}`
            : t("noPrice")}
        </Title>
        {product.price ? <Muted>{product.price.state ? stateLabel(locale, product.price.state) : t("allIndia")}</Muted> : null}
      </Card>
      <Title>{t("mandis")}</Title>
      <Lede>{t("mandiLede")}</Lede>
      <View style={styles.row}>
        {bands.map((band) => (
          <Chip key={band} label={`${band} ${kmLabel(locale)}`} active={radius === band} onPress={() => setRadius(band)} />
        ))}
      </View>
      <Field label={t("freight")} value={freight} onChangeText={setFreight} keyboardType="decimal-pad" />
      {mandiNote ? <Banner>{userMessage(locale, mandiNote)}</Banner> : null}
      {quotes.length === 0 && !mandiNote ? <Lede>{t("noMandis")}</Lede> : null}
      {quotes.map((quote) => (
        <Card key={quote.id}>
          <Lede>
            {quote.mandiName} · {quote.distanceKm} {kmLabel(locale)}
          </Lede>
          <Muted>
            {t("modal")} {formatInr(quote.modalPrice, locale)} / {unitLabel(quote.unit, locale)}
          </Muted>
          <Muted>
            {t("minimum")} {formatInr(quote.minPrice, locale)} · {t("maximum")} {formatInr(quote.maxPrice, locale)}
          </Muted>
          <Muted>
            {t("net")} {formatInr(quote.netPerQuintal, locale)}
          </Muted>
        </Card>
      ))}
      <Title>{t("requirements")}</Title>
      {demands.length === 0 ? <Lede>{t("noneOpen")}</Lede> : null}
      {demands.map((demand) => (
        <Card key={demand.id}>
          <Lede>
            {formatQty(demand.quantity, locale)} {unitLabel(demand.unit, locale)}
          </Lede>
          <Muted>
            {t("neededBy")} {formatDate(demand.neededBy, locale)}
          </Muted>
          <Muted>
            {demand.deliveryDistrict}, {stateLabel(locale, demand.deliveryState)}
          </Muted>
          <Muted>
            {demand.buyerName} · {role(demand.buyerRole)}
          </Muted>
          {demand.variety || demand.grade || demand.offeredPrice != null ? (
            <Muted>
              {[
                demand.variety ? `${t("variety")} ${demand.variety}` : null,
                demand.grade ? `${t("grade")} ${demand.grade}` : null,
                demand.offeredPrice != null
                  ? `${t("offered")} ${formatInr(demand.offeredPrice, locale)} / ${unitLabel(demand.unit, locale)}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Muted>
          ) : null}
          {demand.note ? <Lede>{demand.note}</Lede> : null}
        </Card>
      ))}
      <Title>{t("priceHistory")}</Title>
      {priceHistory.map((price) => (
        <Card key={price.id}>
          <Lede>
            {formatInr(price.price, locale)} / {unitLabel(price.unit, locale)}
          </Lede>
          <Muted>
            {price.state ? stateLabel(locale, price.state) : t("allIndia")} · {formatDate(price.effectiveFrom, locale)}
          </Muted>
        </Card>
      ))}
    </Screen>
  );
}
