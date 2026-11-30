import type { ExpoConfig } from "expo/config";

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "";
const release = apiUrl.startsWith("https://");

const config: ExpoConfig = {
  name: "Farmer market",
  slug: "farmer-market",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "farmermarket",
  userInterfaceStyle: "light",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.projectfarmer.market",
    buildNumber: "1",
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsLocalNetworking: !release,
        NSAllowsArbitraryLoads: !release,
      },
    },
  },
  android: {
    package: "com.projectfarmer.market",
    versionCode: 1,
    usesCleartextTraffic: !release,
    adaptiveIcon: {
      backgroundColor: "#1d6b45",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "expo-speech-recognition",
      {
        microphonePermission: "Farmer market uses the microphone so you can search crops by saying their name.",
        speechRecognitionPermission: "Farmer market uses speech recognition so you can search crops by saying their name.",
        androidSpeechServicePackages: ["com.google.android.googlequicksearchbox"],
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission: "Farmer market uses your location to fill your district and state.",
      },
    ],
    [
      "react-native-google-mobile-ads",
      {
        androidAppId: "ca-app-pub-6996050165769676~1116611166",
        iosAppId: "ca-app-pub-6996050165769676~7528434289",
        delayAppMeasurementInit: true,
        userTrackingUsageDescription: "Farmer market shows ads. This identifier is not used to build a profile of you.",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
