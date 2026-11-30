"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session } from "./types";

const KEY = "farmer.session";

type AuthValue = {
  session: Session | null;
  ready: boolean;
  save: (session: Session) => void;
  clear: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try {
        setSession(JSON.parse(raw) as Session);
      } catch {
        localStorage.removeItem(KEY);
      }
    }
    setReady(true);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      ready,
      save(next) {
        localStorage.setItem(KEY, JSON.stringify(next));
        setSession(next);
      },
      clear() {
        localStorage.removeItem(KEY);
        setSession(null);
      },
    }),
    [session, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
