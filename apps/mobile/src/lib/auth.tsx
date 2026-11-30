import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "./types";

const KEY = "farmer.mobile.session";

const AuthContext = createContext<{
  session: Session | null;
  ready: boolean;
  save: (session: Session) => void;
  signOut: () => void;
} | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Session;
        if (parsed?.token && parsed.user?.role) setSession(parsed);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(() => {
    const save = (next: Session) => {
      setSession(next);
      void AsyncStorage.setItem(KEY, JSON.stringify(next));
    };
    const signOut = () => {
      setSession(null);
      void AsyncStorage.removeItem(KEY);
    };
    return { session, ready, save, signOut };
  }, [session, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
