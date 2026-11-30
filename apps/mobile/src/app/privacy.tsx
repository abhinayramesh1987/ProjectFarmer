import { router } from "expo-router";
import { Button, Lede, Muted, Screen, Title } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function PrivacyScreen() {
  const { t } = useI18n();

  return (
    <Screen>
      <Title>{t("privacy")}</Title>
      <Lede>Farmer market stores the details you enter so farmers and buyers can see prices and requirements.</Lede>
      <Muted>We store your mobile number, name, district, state, and, for a buyer, the organisation name. Farmers can save the crops they sell. Buyers can save the requirements they post. A standards body can publish reference prices.</Muted>
      <Muted>Location is used on this phone to fill the district and state. The map position is not saved.</Muted>
      <Muted>Voice search listens for a crop name on this phone. The recording is not stored.</Muted>
      <Muted>The app shows Google AdMob banners. Ads are requested without a personal profile.</Muted>
      <Muted>Delete account removes the name, mobile number, crops, requirements, and prices saved on that account.</Muted>
      <Button label={t("back")} tone="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
