import { router, Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { TabBarWithAd } from "@/components/TabBarWithAd";
import { theme } from "@/components/ui";
import { useDeleteAccount } from "@/lib/account";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function BuyerTabs() {
  const { signOut } = useAuth();
  const { t } = useI18n();
  const removeAccount = useDeleteAccount();

  function leave() {
    signOut();
    router.replace("/login");
  }

  return (
    <Tabs
      tabBar={(props) => <TabBarWithAd {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.ink,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: theme.bg },
        headerLeft: () => (
          <View style={{ marginLeft: 8 }}>
            <Pressable accessibilityRole="button" onPress={leave} style={{ paddingHorizontal: 8, paddingTop: 4 }}>
              <Text style={{ color: theme.muted }}>{t("signOut")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={removeAccount} style={{ paddingHorizontal: 8, paddingBottom: 4 }}>
              <Text style={{ color: theme.danger }}>{t("deleteAccount")}</Text>
            </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="demands" options={{ title: "Requirements" }} />
      <Tabs.Screen name="prices" options={{ title: "Prices" }} />
    </Tabs>
  );
}
