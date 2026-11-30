"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function MarketLayout({ children }: { children: React.ReactNode }) {
  const { session, ready, clear } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const allowed = session?.user.role === "farmer";

  useEffect(() => {
    if (!ready) return;
    if (!session || session.user.role !== "farmer") {
      if (session) clear();
      router.replace("/login");
    }
  }, [ready, session, clear, router]);

  if (!ready || !allowed) return <p className="main muted">{t("loading")}</p>;
  return <Shell>{children}</Shell>;
}
