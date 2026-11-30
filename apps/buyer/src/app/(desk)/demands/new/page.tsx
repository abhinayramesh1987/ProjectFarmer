"use client";

import { grades, INDIAN_STATES, units } from "@farmer/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProductPicker } from "@/components/ProductPicker";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Grade, Product, Unit } from "@/lib/types";

export default function NewDemandPage() {
  const { session } = useAuth();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState<Unit>("kg");
  const [neededBy, setNeededBy] = useState("");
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
      <>
        <h1>Demands</h1>
        <p>Standards accounts publish prices. Retailers and wholesalers post requirements.</p>
      </>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!session || !product) {
      setError("Choose a crop from search");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/demands", {
        token: session.token,
        body: {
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
        },
      });
      router.push("/demands");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>New requirement</h1>
      <p className="lede">Pick the catalog crop so farmers can find it by any of its names.</p>
      {error ? <p className="banner" role="alert">{error}</p> : null}
      <form className="stack" onSubmit={submit}>
        <ProductPicker
          token={session.token}
          selected={product}
          onSelect={(next) => {
            setProduct(next);
            if (next) setUnit(next.defaultUnit);
          }}
        />
        <div className="split">
          <label className="field">
            <span>Quantity</span>
            <input inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
          </label>
          <label className="field">
            <span>Unit</span>
            <select value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
              {units.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Needed by</span>
            <input data-testid="needed-by" type="date" value={neededBy} onChange={(event) => setNeededBy(event.target.value)} required />
          </label>
        </div>
        <div className="split">
          <label className="field grow">
            <span>Delivery district</span>
            <input value={district} onChange={(event) => setDistrict(event.target.value)} required />
          </label>
          <label className="field grow">
            <span>Delivery state</span>
            <select value={state} onChange={(event) => setState(event.target.value)}>
              {INDIAN_STATES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <div className="split">
          <label className="field grow">
            <span>Variety</span>
            <input data-testid="variety" value={variety} onChange={(event) => setVariety(event.target.value)} placeholder="Red" />
          </label>
          <label className="field">
            <span>Grade</span>
            <select data-testid="grade" value={grade} onChange={(event) => setGrade(event.target.value as Grade | "")}>
              <option value="">Any</option>
              {grades.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Offered price (INR)</span>
            <input data-testid="offered-price" inputMode="decimal" value={offered} onChange={(event) => setOffered(event.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Note</span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button className="btn" type="submit" disabled={busy || !product} data-testid="save-demand">
          Post requirement
        </button>
      </form>
    </>
  );
}
