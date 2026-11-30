import { buyerRoles, normalizePhone, profileSchema, type Role } from "@farmer/shared";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StateField } from "@/components/Pickers";
import { Banner, Button, Chip, Field, Lede, Muted, Screen, styles, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { issueMessage } from "@/lib/format";
import { localeLabel, useI18n } from "@/lib/i18n";
import { readDevicePlace } from "@/lib/place";
import type { SessionUser } from "@/lib/types";

type Step = "phone" | "profile" | "otp";
type Portal = "farmer" | "buyer";

export default function LoginScreen() {
  const { session, ready, save } = useAuth();
  const { t, locale, offered, setLocale, role } = useI18n();
  const [portal, setPortal] = useState<Portal>("farmer");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("Maharashtra");
  const [buyerRole, setBuyerRole] = useState<Role>("retailer");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const districtRef = useRef(district);
  const askedLocation = useRef(false);
  districtRef.current = district;
  const farmer = portal === "farmer";

  useEffect(() => {
    if (!ready || !session) return;
    router.replace(session.user.role === "farmer" ? "/(farmer)/(tabs)" : "/(buyer)/(tabs)");
  }, [ready, session]);

  function text(key: Parameters<typeof t>[0], english: string) {
    return farmer ? t(key) : english;
  }

  async function requestOtp(profile?: { name: string; role: Role; orgName?: string; district: string; state: string }) {
    if (!normalizePhone(phone)) {
      setError(text("phoneInvalid", "Enter a valid 10-digit mobile number"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<{ needsProfile?: boolean; devCode?: string }>("/auth/request-otp", {
        body: { phone, portal, profile },
      });
      if (result.needsProfile) {
        setStep("profile");
        return;
      }
      setDevCode(result.devCode ?? null);
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send the code");
    } finally {
      setBusy(false);
    }
  }

  async function fillFromLocation(force: boolean) {
    setLocating(true);
    setError("");
    const result = await readDevicePlace();
    setLocating(false);
    if ("error" in result) {
      const key =
        result.error === "denied" ? "locationDenied" : result.error === "outside" ? "locationOutside" : "locationFailed";
      const english =
        result.error === "denied"
          ? "Location is off. Type your district, or allow location in Settings."
          : result.error === "outside"
            ? "This location is outside India. Type your district."
            : "Could not read your location. Type your district.";
      setError(text(key, english));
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

  function submitProfile() {
    const profile = {
      name,
      role: farmer ? "farmer" : buyerRole,
      orgName: farmer ? undefined : orgName,
      district,
      state,
    } as const;
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) {
      setError(issueMessage(parsed.error, "Check the profile"));
      return;
    }
    if (!farmer && !orgName.trim()) {
      setError("Organisation name is required");
      return;
    }
    void requestOtp(parsed.data);
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ token: string; user: SessionUser }>("/auth/verify-otp", {
        body: { phone, code, portal },
      });
      save({ token: result.token, user: result.user });
      router.replace(result.user.role === "farmer" ? "/(farmer)/(tabs)" : "/(buyer)/(tabs)");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f4efe6" }} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Screen>
        <Title>{farmer ? t("appName") : "Buyer desk"}</Title>
        <Lede>{farmer ? t("welcome") : "Sign in with your mobile number"}</Lede>
        <View style={styles.row}>
          <Chip
            label={t("farmerPortal")}
            active={farmer}
            onPress={() => {
              setPortal("farmer");
              setStep("phone");
              setError("");
            }}
          />
          <Chip
            label={t("buyerPortal")}
            active={!farmer}
            onPress={() => {
              setPortal("buyer");
              setStep("phone");
              setError("");
            }}
          />
          {farmer ? (
            <Chip label={localeLabel[offered.find((item) => item !== locale) ?? locale]} active={false} onPress={() => setLocale(offered.find((item) => item !== locale) ?? "en")} />
          ) : null}
        </View>
        {error ? <Banner>{error}</Banner> : null}
        {step === "phone" ? (
          <>
            <Field
              label={text("phone", "Mobile number")}
              testID="phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={14}
              autoComplete="tel"
            />
            <Button label={text("continue", "Continue")} onPress={() => void requestOtp()} disabled={busy} />
          </>
        ) : null}
        {step === "profile" ? (
          <>
            <Lede>{farmer ? t("profileTitle") : "Create your buyer profile"}</Lede>
            <Field label={text("name", "Your name")} value={name} onChangeText={setName} />
            {farmer ? null : (
              <>
                <Field label="Organisation" value={orgName} onChangeText={setOrgName} />
                <Muted>Role</Muted>
                <View style={styles.row}>
                  {buyerRoles.map((item) => (
                    <Chip key={item} label={role(item)} active={buyerRole === item} onPress={() => setBuyerRole(item)} />
                  ))}
                </View>
              </>
            )}
            <Button
              label={locating ? text("locating", "Finding your district…") : text("useLocation", "Use my location")}
              onPress={() => void fillFromLocation(true)}
              disabled={locating}
              tone="ghost"
              testID="use-location"
            />
            <Field label={text("district", "District")} value={district} onChangeText={setDistrict} />
            <StateField label={text("state", "State")} value={state} onChange={setState} />
            <Button label={text("continue", "Continue")} onPress={submitProfile} disabled={busy} />
          </>
        ) : null}
        {step === "otp" ? (
          <>
            <Field
              label={text("code", "One-time code")}
              testID="otp"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
            />
            {__DEV__ && devCode ? <Muted>{text("devCode", "Development code")}: {devCode}</Muted> : null}
            <Button label={text("verify", "Verify")} onPress={() => void verify()} disabled={busy} testID="verify" />
          </>
        ) : null}
        {__DEV__ ? (
          <Muted>Demo: 9000000001 farmer, 9000000002 retailer, 9000000003 wholesaler, 9000000004 standards. Code 123456.</Muted>
        ) : null}
        <Button label={t("privacy")} tone="ghost" onPress={() => router.push("/privacy")} />
        </Screen>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
