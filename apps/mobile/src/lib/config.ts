import Constants from "expo-constants";
import { Platform } from "react-native";

function packagerHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    "";
  const host = hostUri.split(":")[0];
  if (!host || host === "localhost" || host === "127.0.0.1") return null;
  return host;
}

/** API origin for the simulator, emulator, or a phone on the same network. */
export function apiBase(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!__DEV__) return fromEnv?.startsWith("https://") ? fromEnv : "";
  if (fromEnv) return fromEnv;
  const host = packagerHost();
  if (host) return `http://${host}:4000`;
  if (Platform.OS === "android") return "http://10.0.2.2:4000";
  return "http://localhost:4000";
}
