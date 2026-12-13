import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Mic } from "lucide-react";
import { parseClinicalVoice, parseTranscriptionResponse } from "@/lib/voice-commander";
import type { SubscribeFinalTranscript, VoiceAction } from "@/lib/voice-commander";

type Result = { isFinal: boolean; 0?: { transcript: string } };
type SpeechInput = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  addEventListener: {
    (
      name: "result",
      callback: (event: { resultIndex: number; results: ArrayLike<Result> }) => void,
      options: AddEventListenerOptions,
    ): void;
    (
      name: "error",
      callback: (event: { error: string }) => void,
      options: AddEventListenerOptions,
    ): void;
    (name: "end", callback: () => void, options: AddEventListenerOptions): void;
  };
  start: () => void;
  stop: () => void;
  abort: () => void;
};
declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechInput;
    webkitSpeechRecognition?: new () => SpeechInput;
  }
}

export function ClinicalListener({
  apply, subscribeFinal,
}: {
  subscribeFinal?: SubscribeFinalTranscript | undefined;
  apply: (actions: ReadonlyArray<VoiceAction>) => string;
}): ReactNode {
  const active = useRef<SpeechInput | null>(null);
  const listeners = useRef<AbortController | null>(null);
  const dispatch = useRef(apply);
  useEffect((): void => {
    dispatch.current = apply;
  }, [apply]);
  const [listening, setListening] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  useEffect(
    (): (() => void) => (): void => {
      const r = active.current;
      if (r !== null) {
        listeners.current?.abort();
        r.abort();
        active.current = null;
      }
    },
    [],
  );
  useEffect((): (() => void) | undefined => subscribeFinal?.((json): void => {
    const plan = parseTranscriptionResponse(json);
    setExpanded(true);
    setMessage(plan.error || dispatch.current(plan.actions));
  }), [subscribeFinal]);
  function run(value: string): void {
    setText(value);
    const plan = parseClinicalVoice(value);
    setMessage(plan.error || dispatch.current(plan.actions));
  }
  function toggle(): void {
    setExpanded(true);
    if (active.current !== null) {
      active.current.stop();
      return;
    }
    const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (Constructor === undefined) {
      setMessage("Ditado indisponível neste navegador. Digite o comando abaixo.");
      return;
    }
    const r = new Constructor();
    active.current = r;
    r.lang = "pt-BR";
    r.continuous = false;
    r.interimResults = false;
    const finals = new Map<number, string>();
    let failed = false;
    const controller = new AbortController();
    listeners.current = controller;
    const options = { signal: controller.signal };
    r.addEventListener(
      "result",
      (e): void => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          if (result?.isFinal === true) {
            finals.set(i, result[0]?.transcript ?? "");
          }
        }
        setText(Array.from(finals.values()).join(" "));
      },
      options,
    );
    r.addEventListener(
      "error",
      (e): void => {
        failed = true;
        setMessage("Ditado interrompido (" + e.error + "). Você pode digitar o comando.");
      },
      options,
    );
    r.addEventListener(
      "end",
      (): void => {
        controller.abort();
        active.current = null;
        setListening(false);
        if (!failed && finals.size > 0) {
          run(Array.from(finals.values()).join(" "));
        }
      },
      options,
    );
    try {
      r.start();
      setListening(true);
      setMessage("Ouvindo em português…");
    } catch {
      controller.abort();
      active.current = null;
      setListening(false);
      setMessage("Microfone indisponível. Digite o comando.");
    }
  }
  return (
    <div>
      <button
        type="button"
        className={listening ? "pax-well" : "pax-key"}
        aria-pressed={listening}
        onClick={toggle}
      >
        <Mic size={15} />
        {listening ? "Concluir ditado" : "Ouvinte Clínico"}
      </button>
      {expanded ? (
        <form
          onSubmit={(e): void => {
            e.preventDefault();
            run(text);
          }}
        >
          <input
            aria-label="Comando clínico"
            value={text}
            onChange={(e): void => {
              setText(e.target.value);
            }}
            placeholder="Dente 23, face vestibular, lente de porcelana"
          />
          <button className="pax-key" type="submit" disabled={listening}>
            Executar
          </button>
          <span role="status">{message}</span>
        </form>
      ) : null}
    </div>
  );
}
