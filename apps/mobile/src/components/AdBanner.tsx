import { useEffect } from "react";
import { Platform, View } from "react-native";
import mobileAds, { BannerAd, BannerAdSize, TestIds } from "react-native-google-mobile-ads";
import { theme } from "@/components/ui";

let started = false;

const bannerUnits = {
  ios: process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID || "ca-app-pub-6996050165769676/8893873889",
  android: process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID || "ca-app-pub-6996050165769676/3551202817",
};

function bannerUnitId() {
  if (__DEV__) return TestIds.ADAPTIVE_BANNER;
  if (Platform.OS === "ios") return bannerUnits.ios;
  if (Platform.OS === "android") return bannerUnits.android;
  return undefined;
}

export function AdBanner() {
  const unitId = bannerUnitId();

  useEffect(() => {
    if (started) return;
    started = true;
    mobileAds()
      .initialize()
      .catch(() => undefined);
  }, []);

  if (!unitId) return null;

  return (
    <View style={{ alignItems: "center", backgroundColor: theme.bg }}>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
      />
    </View>
  );
}
