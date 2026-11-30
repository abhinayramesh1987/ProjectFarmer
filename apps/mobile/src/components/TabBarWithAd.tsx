import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdBanner } from "@/components/AdBanner";
import { theme } from "@/components/ui";

type TabRoute = { key: string; name: string };
type TabBarProps = {
  state: { index: number; routes: TabRoute[] };
  descriptors: Record<string, { options: { title?: unknown } }>;
  navigateToTab: (routeKey: string) => void;
};

export function TabBarWithAd({ state, descriptors, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ backgroundColor: theme.card, borderTopColor: theme.line, borderTopWidth: 1, paddingBottom: insets.bottom }}>
      <AdBanner />
      <View style={{ flexDirection: "row" }}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const title = descriptors[route.key]?.options.title;
          const label = typeof title === "string" ? title : route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              onPress={() => navigateToTab(route.key)}
              style={{ flex: 1, alignItems: "center", paddingVertical: 12 }}
            >
              <Text style={{ color: focused ? theme.green : theme.muted, fontWeight: "700" }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
