import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { theme } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function Gate() {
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
  return <Redirect href="/(buyer)/(tabs)" />;
}
