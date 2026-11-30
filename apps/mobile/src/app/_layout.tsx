import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { theme } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";

export default function RootLayout() {
  return (
    <AuthProvider>
      <I18nProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
      </I18nProvider>
    </AuthProvider>
  );
}
