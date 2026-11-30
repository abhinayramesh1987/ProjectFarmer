"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { deskLabel, stateLabel } from "@farmer/shared";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localeLabel, useI18n } from "@/lib/i18n";

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, clear } = useAuth();
  const { locale, offered, setLocale, role, t } = useI18n();
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";

  return (
    <>
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="mark" aria-hidden="true" />
          {deskLabel(locale, "desk")}
        </Link>
        <nav className="nav">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>{deskLabel(locale, "home")}</Link>
          <Link href="/demands" aria-current={pathname.startsWith("/demands") ? "page" : undefined}>{deskLabel(locale, "demands")}</Link>
          <Link href="/prices" aria-current={pathname.startsWith("/prices") ? "page" : undefined}>{deskLabel(locale, "prices")}</Link>
          <Link href="/farmers" aria-current={pathname.startsWith("/farmers") ? "page" : undefined}>{deskLabel(locale, "farmers")}</Link>
        </nav>
        <div className="tools">
          <div className="seg" role="group" aria-label={t("language")}>
            {offered.map((item) => (
              <button key={item} type="button" aria-pressed={locale === item} onClick={() => setLocale(item)}>
                {localeLabel[item]}
              </button>
            ))}
          </div>
          {session ? <span className="badge">{role(session.user.role)}</span> : null}
          {canPost ? <Link className="btn" href="/demands/new">{deskLabel(locale, "newDemand")}</Link> : null}
          <button className="btn ghost" type="button" onClick={() => { clear(); router.replace("/login"); }}>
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
        {session ? (
          <p className="muted">
            {session.user.orgName || session.user.name} · {session.user.district}, {stateLabel(locale, session.user.state)}
          </p>
        ) : null}
        {children}
      </main>
    </>
  );
}
