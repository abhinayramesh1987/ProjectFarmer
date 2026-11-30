"use client";

import { INDIAN_STATES, readBrowserPlace, stateLabel, userMessage } from "@farmer/shared";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { SessionUser } from "@/lib/types";

type Step = "phone" | "profile" | "otp";

export default function LoginPage() {
  const router = useRouter();
  const { session, ready, save } = useAuth();
  const { t, locale, placeState } = useI18n();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("Maharashtra");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const districtRef = useRef(district);
  const askedLocation = useRef(false);
  const stateTouched = useRef(false);
  districtRef.current = district;

  useEffect(() => {
    if (ready && session?.user.role === "farmer") router.replace("/");
  }, [ready, session, router]);

  useEffect(() => {
    if (placeState && !stateTouched.current) setState(placeState);
  }, [placeState]);

  async function fillFromLocation(force: boolean) {
    setLocating(true);
    setError("");
    const result = await readBrowserPlace();
    setLocating(false);
    if ("error" in result) {
      const key = result.error === "denied" ? "locationDenied" : result.error === "outside" ? "locationOutside" : "locationFailed";
      setError(t(key));
      return;
    }
    if (force || !districtRef.current.trim()) {
      setDistrict(result.district);
      setState(result.state);
    }
  }

  useEffect(() => {
    if (step !== "profile") {
      askedLocation.current = false;
      return;
    }
    if (askedLocation.current) return;
    askedLocation.current = true;
    void fillFromLocation(false);
  }, [step]);

  async function requestOtp(profile?: { name: string; district: string; state: string }) {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ needsProfile?: boolean; devCode?: string }>("/auth/request-otp", {
        body: {
          phone,
          portal: "farmer",
          profile: profile ? { ...profile, role: "farmer" } : undefined,
        },
      });
      if (result.needsProfile) {
        setStep("profile");
        return;
      }
      setDevCode(result.devCode ?? null);
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("farmerOnly"));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ token: string; user: SessionUser }>("/auth/verify-otp", {
        body: { phone, code, portal: "farmer" },
      });
      if (result.user.role !== "farmer") {
        setError(t("farmerOnly"));
        return;
      }
      save({ token: result.token, user: result.user });
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth card stack">
      <h1 className="display" style={{ fontSize: "2.2rem" }}>{t("appName")}</h1>
      <p className="lede">{t("welcome")}</p>
      {error ? <p className="banner" role="alert">{userMessage(locale, error)}</p> : null}

      {step === "phone" ? (
        <form className="stack" onSubmit={(event) => { event.preventDefault(); void requestOtp(); }}>
          <label className="field">
            <span>{t("phone")}</span>
            <input data-testid="phone" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required />
          </label>
          <button className="btn" type="submit" disabled={busy}>{t("continue")}</button>
        </form>
      ) : null}

      {step === "profile" ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void requestOtp({ name, district, state });
          }}
        >
          <h2>{t("profileTitle")}</h2>
          <label className="field">
            <span>{t("name")}</span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <button className="btn ghost" type="button" data-testid="use-location" disabled={locating} onClick={() => void fillFromLocation(true)}>
            {locating ? t("locating") : t("useLocation")}
          </button>
          <label className="field">
            <span>{t("district")}</span>
            <input value={district} onChange={(event) => setDistrict(event.target.value)} required />
          </label>
          <label className="field">
            <span>{t("state")}</span>
            <select value={state} onChange={(event) => { stateTouched.current = true; setState(event.target.value); }}>
              {INDIAN_STATES.map((item) => <option key={item} value={item}>{stateLabel(locale, item)}</option>)}
            </select>
          </label>
          <button className="btn" type="submit" disabled={busy}>{t("continue")}</button>
        </form>
      ) : null}

      {step === "otp" ? (
        <form className="stack" onSubmit={verify}>
          <label className="field">
            <span>{t("code")}</span>
            <input data-testid="otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required />
          </label>
          {process.env.NODE_ENV === "development" && devCode ? <p className="muted" data-testid="dev-code">{t("devCode")}: {devCode}</p> : null}
          <button className="btn" type="submit" disabled={busy} data-testid="verify">{t("verify")}</button>
        </form>
      ) : null}
      <p className="muted"><a href="/privacy">{t("privacy")}</a></p>
    </main>
  );
}
