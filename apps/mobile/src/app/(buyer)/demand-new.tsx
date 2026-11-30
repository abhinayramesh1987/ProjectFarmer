import { createDemandSchema, grades, units } from "@farmer/shared";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ProductPicker, StateField } from "@/components/Pickers";
import { Banner, Button, Chip, Field, Lede, Screen, styles, Title } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { issueMessage, plusDays } from "@/lib/format";
import type { Grade, Product, Unit } from "@/lib/types";

export default function NewDemand() {
  const { session } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState<Unit>("kg");
  const [neededBy, setNeededBy] = useState(plusDays(14));
  const [district, setDistrict] = useState(session?.user.district ?? "");
  const [state, setState] = useState(session?.user.state ?? "Maharashtra");
  const [note, setNote] = useState("");
  const [variety, setVariety] = useState("");
  const [grade, setGrade] = useState<Grade | "">("");
  const [offered, setOffered] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canPost = session?.user.role === "retailer" || session?.user.role === "wholesaler";

  if (!session) return null;
  if (!canPost) {
    return (
      <Screen>
        <Title>Requirements</Title>
        <Lede>Standards accounts publish prices. Retailers and wholesalers post requirements.</Lede>
      </Screen>
    );
  }

  async function submit() {
    if (!session || !product) {
      setError("Choose a crop from search");
      return;
    }
    const parsed = createDemandSchema.safeParse({
      productId: product.id,
      quantity: Number(quantity),
      unit,
      neededBy,
      deliveryDistrict: district,
      deliveryState: state,
      note: note.trim() || undefined,
      variety: variety.trim() || undefined,
      grade: grade || undefined,
      offeredPrice: offered.trim() ? Number(offered) : undefined,
    });
    if (!parsed.success) {
      setError(issueMessage(parsed.error, "Check the requirement"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/demands", { token: session.token, body: parsed.data });
      router.replace("/(buyer)/(tabs)/demands");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>New requirement</Title>
      <Lede>Pick the catalog crop so farmers can find it by any of its names.</Lede>
      {error ? <Banner>{error}</Banner> : null}
      <ProductPicker
        token={session.token}
        state={session.user.state}
        selected={product}
        onSelect={(next) => {
          setProduct(next);
          if (next) setUnit(next.defaultUnit);
        }}
      />
      <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />
      <ViewRow unit={unit} onChange={setUnit} />
      <Field label="Needed by" value={neededBy} onChangeText={setNeededBy} autoCapitalize="none" placeholder="2026-12-12" />
      <Field label="Delivery district" value={district} onChangeText={setDistrict} />
      <StateField label="Delivery state" value={state} onChange={setState} />
      <Field label="Variety" value={variety} onChangeText={setVariety} placeholder="Red" />
      <Lede>Grade</Lede>
      <View style={styles.row}>
        <Chip label="Any" active={grade === ""} onPress={() => setGrade("")} />
        {grades.map((item) => (
          <Chip key={item} label={item} active={grade === item} onPress={() => setGrade(item)} />
        ))}
      </View>
      <Field label="Offered price (INR)" value={offered} onChangeText={setOffered} keyboardType="decimal-pad" />
      <Field label="Note" value={note} onChangeText={setNote} multiline />
      <Button label="Post requirement" onPress={() => void submit()} disabled={busy || !product} testID="save-demand" />
    </Screen>
  );
}

function ViewRow({ unit, onChange }: { unit: Unit; onChange: (unit: Unit) => void }) {
  return (
    <>
      <Lede>Unit</Lede>
      <View style={styles.row}>
        {units.map((item) => (
          <Chip key={item} label={item} active={unit === item} onPress={() => onChange(item)} />
        ))}
      </View>
    </>
  );
}
