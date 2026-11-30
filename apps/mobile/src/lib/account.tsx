import { router } from "expo-router";
import { Alert } from "react-native";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export function useDeleteAccount() {
  const { session, signOut } = useAuth();
  const { t } = useI18n();

  return () => {
    Alert.alert(t("deleteAccount"), t("deleteAccountBody"), [
      { text: t("back"), style: "cancel" },
      {
        text: t("deleteAccount"),
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!session) return;
            try {
              await api("/auth/me", { method: "DELETE", token: session.token });
              signOut();
              router.replace("/login");
            } catch (error) {
              Alert.alert(error instanceof ApiError ? error.message : "Could not delete the account");
            }
          })();
        },
      },
    ]);
  };
}
