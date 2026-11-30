"use client";

import { useEffect, useRef, useState } from "react";
import { intlTag } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

type SpeechResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function SearchBox({
  value,
  onChange,
  onSearch,
  locale,
  placeholder,
  searchLabel,
  micLabel,
  listeningLabel,
  hint,
  unsupported,
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
  locale: Locale;
  placeholder: string;
  searchLabel: string;
  micLabel: string;
  listeningLabel: string;
  hint: string;
  unsupported: string;
}) {
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(Boolean(recognitionCtor()));
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        /* already stopped */
      }
    };
  }, []);

  function toggleMic() {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setSupported(false);
      setVoiceError(unsupported);
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      return;
    }
    const recognition = new Ctor();
    recognition.lang = intlTag(locale);
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
      if (!transcript) return;
      onChange(transcript);
      onSearch(transcript);
    };
    recognition.onerror = () => setVoiceError(unsupported);
    recognition.onend = () => setListening(false);
    recRef.current = recognition;
    setVoiceError(null);
    setListening(true);
    recognition.start();
  }

  return (
    <div>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(value);
        }}
      >
        <label className="field grow">
          <span className="label">{searchLabel}</span>
          <input
            data-testid="search-input"
            value={value}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
        <button
          className="btn mic"
          type="button"
          data-testid="mic"
          aria-pressed={listening}
          aria-label={micLabel}
          onClick={toggleMic}
        >
          {listening ? listeningLabel : micLabel}
        </button>
        <button className="btn" type="submit" data-testid="search-submit">
          {searchLabel}
        </button>
      </form>
      <p className="voice-note" data-testid="voice-note">
        {voiceError ?? (!supported ? unsupported : hint)}
      </p>
    </div>
  );
}
