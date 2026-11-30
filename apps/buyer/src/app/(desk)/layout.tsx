"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/lib/auth";

const allowed = new Set(["retailer", "wholesaler", "standards_body"]);

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  const { session, ready, clear } = useAuth();
  const router = useRouter();
  const ok = session ? allowed.has(session.user.role) : false;

  useEffect(() => {
    if (!ready) return;
    if (!session || !allowed.has(session.user.role)) {
      if (session) clear();
      router.replace("/login");
    }
  }, [ready, session, clear, router]);

  if (!ready || !ok) return <p className="main muted">Loading…</p>;
  return <Shell>{children}</Shell>;
}
