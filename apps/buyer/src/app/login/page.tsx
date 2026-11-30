"use client";

import { INDIAN_STATES, buyerRoles, readBrowserPlace } from "@farmer/shared";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { roleLabel } from "@/lib/format";
import type { Role, SessionUser } from "@/lib/types";

type Step = "phone" | "profile" | "otp";

export default function LoginPage() {
  const router = useRouter();
  const { session, ready, save } = useAuth();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("Maharashtra");
  const [role, setRole] = useState<Role>("retailer");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const districtRef = useRef(district);
  const askedLocation = useRef(false);
  districtRef.current = district;

  useEffect(() => {
    if (ready && session && session.user.role !== "farmer") router.replace("/");
  }, [ready, session, router]);

  async function fillFromLocation(force: boolean) {
    setLocating(true);
    setError("");
    const result = await readBrowserPlace();
    setLocating(false);
    if ("error" in result) {
      setError(
        result.error === "denied"
          ? "Location is off. Type your district, or allow location in the browser."
          : result.error === "outside"
            ? "This location is outside India. Type your district."
            : "Could not read your location. Type your district.",
      );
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

  async function requestOtp(profile?: {
    name: string;
    orgName: string;
    district: string;
    state: string;
    role: Role;
  }) {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ needsProfile?: boolean; devCode?: string }>("/auth/request-otp", {
        body: { phone, portal: "buyer", profile },
      });
      if (result.needsProfile) {
        setStep("profile");
        return;
      }
      setDevCode(result.devCode ?? null);
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send a code");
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
        body: { phone, code, portal: "buyer" },
      });
      if (result.user.role === "farmer") {
        setError("This number is a farmer account. Use the farmer app.");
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
      <h1>Buyer desk</h1>
      <p className="lede">Retailers, wholesalers, and the standards body sign in here.</p>
      {error ? <p className="banner" role="alert" data-testid="login-error">{error}</p> : null}

      {step === "phone" ? (
        <form className="stack" onSubmit={(event) => { event.preventDefault(); void requestOtp(); }}>
          <label className="field">
            <span>Mobile number</span>
            <input data-testid="phone" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required />
          </label>
          <button className="btn" type="submit" disabled={busy}>Continue</button>
        </form>
      ) : null}

      {step === "profile" ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void requestOtp({ name, orgName, district, state, role });
          }}
        >
          <h2>Create your organisation profile</h2>
          <label className="field">
            <span>Your name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="field">
            <span>Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {buyerRoles.map((item) => <option key={item} value={item}>{roleLabel(item)}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Organisation</span>
            <input value={orgName} onChange={(event) => setOrgName(event.target.value)} required />
          </label>
          <button className="btn ghost" type="button" data-testid="use-location" disabled={locating} onClick={() => void fillFromLocation(true)}>
            {locating ? "Finding your district…" : "Use my location"}
          </button>
          <label className="field">
            <span>District</span>
            <input value={district} onChange={(event) => setDistrict(event.target.value)} required />
          </label>
          <label className="field">
            <span>State</span>
            <select value={state} onChange={(event) => setState(event.target.value)}>
              {INDIAN_STATES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <button className="btn" type="submit" disabled={busy}>Continue</button>
        </form>
      ) : null}

      {step === "otp" ? (
        <form className="stack" onSubmit={verify}>
          <label className="field">
            <span>One-time code</span>
            <input data-testid="otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required />
          </label>
          {process.env.NODE_ENV === "development" && devCode ? <p className="muted" data-testid="dev-code">Development code: {devCode}</p> : null}
          <button className="btn" type="submit" disabled={busy} data-testid="verify">Verify</button>
        </form>
      ) : null}
      <p className="muted"><a href="/privacy">Privacy</a></p>
    </main>
  );
}
