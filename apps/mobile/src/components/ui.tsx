import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

export const theme = {
  bg: "#f4efe6",
  card: "#fffdf8",
  ink: "#1c1915",
  muted: "#5e584e",
  line: "#e3dacb",
  green: "#1d6b45",
  greenSoft: "#e5f2eb",
  danger: "#8d2f2f",
  dangerSoft: "#f8e8e4",
};

export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Lede({ children }: { children: React.ReactNode }) {
  return <Text style={styles.lede}>{children}</Text>;
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Banner({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.banner}>
      <Text style={styles.bannerText}>{children}</Text>
    </View>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Field({
  label,
  ...input
}: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#8a8174" style={styles.input} {...input} />
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  tone = "solid",
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "solid" | "ghost" | "danger";
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, tone === "ghost" && styles.ghost, tone === "danger" && styles.danger, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, tone !== "solid" && styles.buttonTextDark]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.chip, active && styles.chipOn]}>
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: "700", color: theme.ink },
  lede: { fontSize: 16, lineHeight: 22, color: theme.muted },
  muted: { color: theme.muted, fontSize: 14 },
  banner: { backgroundColor: theme.dangerSoft, borderRadius: 12, padding: 12 },
  bannerText: { color: theme.danger, fontSize: 15 },
  card: {
    backgroundColor: theme.card,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: theme.line,
  },
  field: { gap: 6 },
  label: { color: theme.muted, fontSize: 13, fontWeight: "600" },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.ink,
  },
  button: {
    backgroundColor: theme.green,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  ghost: { backgroundColor: theme.greenSoft },
  danger: { backgroundColor: theme.dangerSoft },
  disabled: { opacity: 0.55 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  buttonTextDark: { color: theme.green },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#efe6d6",
  },
  chipOn: { backgroundColor: theme.green },
  chipText: { color: theme.ink, fontSize: 14 },
  chipTextOn: { color: "#fff", fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  crop: { fontSize: 18, fontWeight: "700", color: theme.ink },
  meta: { color: theme.muted, fontSize: 14 },
});
