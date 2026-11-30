import { INDIAN_STATES, stateLabel } from "@farmer/shared";
import { cropName } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";
import { SearchField } from "./SearchField";
import { theme } from "./ui";

export function StateField({
  label,
  value,
  onChange,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  allLabel?: string;
}) {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const options = allLabel ? ["", ...INDIAN_STATES] : [...INDIAN_STATES];
  const shown = value ? stateLabel(locale, value) : allLabel || t("state");

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" style={styles.input} onPress={() => setOpen(true)}>
        <Text style={styles.inputText}>{shown}</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.close}>
            <Text style={styles.closeText}>{t("back")}</Text>
          </Pressable>
          <FlatList
            data={options}
            keyExtractor={(item) => item || "all"}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                style={styles.option}
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                }}
              >
                <Text style={styles.optionText}>{item ? stateLabel(locale, item) : allLabel}</Text>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

export function ProductPicker({
  token,
  state,
  selected,
  onSelect,
}: {
  token: string;
  state: string;
  selected: Product | null;
  onSelect: (product: Product | null) => void;
}) {
  const { locale, t } = useI18n();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setResults([]);
      return;
    }
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ q: query, state });
      api<{ results: Product[] }>(`/products/search?${params}`, { token })
        .then((data) => {
          setResults(data.results);
          setError("");
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Search failed"));
    }, 200);
    return () => clearTimeout(handle);
  }, [q, state, token]);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{t("crop")}</Text>
      {selected ? (
        <View style={styles.selected}>
          <Text style={styles.selectedText}>{cropName(locale, selected)}</Text>
          <Pressable accessibilityRole="button" onPress={() => onSelect(null)}>
            <Text style={styles.clear}>{t("remove")}</Text>
          </Pressable>
        </View>
      ) : null}
      <SearchField
        value={q}
        onChangeText={setQ}
        onSubmit={setQ}
        placeholder={t("searchPlaceholder")}
        locale={locale}
        labels={{
          search: t("search"),
          mic: t("mic"),
          listening: t("listening"),
          voiceUnsupported: t("voiceUnsupported"),
          voiceDenied: t("voiceDenied"),
          voiceFailed: t("voiceFailed"),
          voiceHint: t("voiceHint"),
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {results.map((product) => (
        <Pressable
          key={product.id}
          accessibilityRole="button"
          style={styles.option}
          onPress={() => {
            onSelect(product);
            setResults([]);
            setQ("");
          }}
        >
          <Text style={styles.optionText}>{cropName(locale, product)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: theme.muted, fontSize: 13, fontWeight: "600" },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  inputText: { fontSize: 16, color: theme.ink },
  modal: { flex: 1, backgroundColor: theme.bg, paddingTop: 56 },
  close: { paddingHorizontal: 16, paddingBottom: 8 },
  closeText: { color: theme.green, fontWeight: "700", fontSize: 16 },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    backgroundColor: theme.card,
  },
  optionText: { fontSize: 16, color: theme.ink },
  selected: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: theme.greenSoft,
    borderRadius: 12,
    padding: 12,
  },
  selectedText: { color: theme.ink, fontWeight: "700", flex: 1 },
  clear: { color: theme.green, fontWeight: "700" },
  error: { color: theme.danger },
});
