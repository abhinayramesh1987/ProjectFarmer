import { Redirect, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { theme } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function BuyerLayout() {
  const { ready, session } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={theme.green} />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (session.user.role === "farmer") return <Redirect href="/(farmer)/(tabs)" />;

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
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Desk" }} />
        <Stack.Screen name="demand-new" options={{ title: "New requirement" }} />
      </Stack>
    </>
  );
}
