"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { stateLabel } from "@farmer/shared";
import { localeLabel, useI18n } from "@/lib/i18n";

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, clear } = useAuth();
  const { t, locale, offered, setLocale } = useI18n();

  return (
    <>
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="mark" aria-hidden="true" />
          {t("appName")}
        </Link>
        <nav className="nav">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
            {t("search")}
          </Link>
          <Link href="/farm" aria-current={pathname.startsWith("/farm") ? "page" : undefined}>
            {t("myFarm")}
          </Link>
          <Link href="/demands" aria-current={pathname.startsWith("/demands") ? "page" : undefined}>
            {t("requirements")}
          </Link>
        </nav>
        <div className="tools">
          <div className="seg" role="group" aria-label={t("language")}>
            {offered.map((item) => (
              <button key={item} type="button" aria-pressed={locale === item} onClick={() => setLocale(item)}>
                {localeLabel[item]}
              </button>
            ))}
          </div>
          <button
            className="btn ghost"
            type="button"
            onClick={() => {
              clear();
              router.replace("/login");
            }}
          >
            {t("signOut")}
          </button>
          {session ? (
            <button
              className="btn ghost"
              type="button"
              onClick={() => {
                if (!window.confirm(t("deleteAccountBody"))) return;
                void api("/auth/me", { method: "DELETE", token: session.token })
                  .then(() => {
                    clear();
                    router.replace("/login");
                  })
                  .catch((error: unknown) => {
                    window.alert(error instanceof ApiError ? error.message : "Could not delete the account");
                  });
              }}
            >
              {t("deleteAccount")}
            </button>
          ) : null}
        </div>
      </header>
      <main className="main">
        {session ? <p className="muted">{session.user.name} · {session.user.district}, {stateLabel(locale, session.user.state)}</p> : null}
        {children}
      </main>
    </>
  );
}
