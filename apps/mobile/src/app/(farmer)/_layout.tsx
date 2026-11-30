import { Redirect, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { theme } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function FarmerLayout() {
  const { ready, session } = useAuth();
  const { t } = useI18n();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.green} />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (session.user.role !== "farmer") return <Redirect href="/(buyer)/(tabs)" />;

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.ink,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t("appName") }} />
        <Stack.Screen name="product/[id]" options={{ title: "Crop" }} />
      </Stack>
    </>
  );
}
