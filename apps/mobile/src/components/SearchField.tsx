import { intlTag } from "@farmer/shared";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Locale } from "@/lib/types";
import { theme } from "./ui";

export function SearchField({
  value,
  onChangeText,
  onSubmit,
  placeholder,
  locale,
  labels,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder: string;
  locale: Locale;
  labels: {
    search: string;
    mic: string;
    listening: string;
    voiceUnsupported: string;
    voiceDenied: string;
    voiceFailed: string;
    voiceHint: string;
  };
}) {
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results[0]?.transcript?.trim() ?? "";
    if (!text) return;
    onChangeText(text);
    if (event.isFinal) onSubmit(text);
  });
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    if (event.error === "not-allowed") setNote(labels.voiceDenied);
    else if (event.error !== "aborted" && event.error !== "no-speech") setNote(labels.voiceFailed);
  });

  useEffect(() => {
    return () => {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Recognition was never started.
      }
    };
  }, []);

  async function toggleVoice() {
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    setNote(null);
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setNote(labels.voiceUnsupported);
        return;
      }
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setNote(labels.voiceDenied);
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: intlTag(locale),
        interimResults: true,
        continuous: false,
        iosTaskHint: "search",
      });
    } catch {
      setNote(labels.voiceUnsupported);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <TextInput
          testID="search-input"
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#8a8174"
          style={styles.input}
          returnKeyType="search"
          onSubmitEditing={() => onSubmit(value)}
          autoCorrect={false}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? labels.listening : labels.mic}
          accessibilityState={{ selected: listening }}
          onPress={() => void toggleVoice()}
          style={[styles.mic, listening && styles.micOn]}
        >
          <Text style={[styles.micText, listening && styles.micTextOn]}>{listening ? "●" : "🎤"}</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={() => onSubmit(value)} style={styles.search}>
        <Text style={styles.searchText}>{labels.search}</Text>
      </Pressable>
      <Text style={styles.hint}>{note ?? (listening ? labels.listening : labels.voiceHint)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  bar: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: theme.ink,
  },
  mic: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.greenSoft,
  },
  micOn: { backgroundColor: theme.danger },
  micText: { fontSize: 18 },
  micTextOn: { color: "#fff" },
  search: {
    backgroundColor: theme.green,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  searchText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  hint: { color: theme.muted, fontSize: 13 },
});
