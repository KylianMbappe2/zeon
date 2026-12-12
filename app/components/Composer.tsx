import { ArrowUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MAX_REQUEST } from "@/src/view/view-state";

export type Mode = "live" | "replay";

/** Live or recorded: an iOS segmented control. */
export function ModeSwitch({ mode, running, onMode }: { mode: Mode; running: boolean; onMode: (m: Mode) => void }) {
  return (
    <fieldset className="glass flex rounded-full p-1 disabled:opacity-60" disabled={running}>
      <legend className="sr-only">Modo</legend>
      {(["live", "replay"] as const).map((m) => (
        <label key={m} className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors has-focus-visible:outline-3 has-focus-visible:outline-blue/60 ${mode === m ? "bg-fill text-ink" : "text-ink-2 hover:text-ink"}`}>
          <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => onMode(m)} className="sr-only" />
          {m === "live" ? "En vivo" : "Repetición"}
        </label>
      ))}
    </fieldset>
  );
}

/** The message bar: you write to your Muse. In Repetición it shows the recorded request. */
export function Composer({ mode, recorded, running, onStart }: { mode: Mode; recorded?: string; running: boolean; onStart: (request: string) => void }) {
  const [text, setText] = useState("");
  const replay = mode === "replay";
  function submit(e: FormEvent) {
    e.preventDefault();
    onStart(text.trim());
    if (!replay) setText("");
  }
  return (
    <form onSubmit={submit} className="glass flex items-center gap-3 rounded-[28px] py-2 pr-2 pl-5 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-blue/60">
      <label htmlFor="request" className="sr-only">
        Escríbele a tu Muse
      </label>
      <input
        id="request"
        value={replay ? (recorded ?? "") : text}
        onChange={(e) => setText(e.target.value)}
        readOnly={replay}
        maxLength={MAX_REQUEST}
        autoComplete="off"
        placeholder="Dile a tu Muse qué buscas y tu tope"
        className="min-w-0 flex-1 bg-transparent py-1 text-[15px] outline-none placeholder:text-ink-3"
      />
      <button
        type="submit"
        disabled={running || (!replay && !text.trim())}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-blue px-5 py-2.5 text-[15px] font-medium text-white transition-transform enabled:hover:brightness-110 enabled:active:scale-95 disabled:bg-fill disabled:text-ink-3"
      >
        {running ? "Buscando…" : replay ? "Reproducir" : "Buscar"}
        <ArrowUp aria-hidden className="size-4" strokeWidth={2.5} />
      </button>
    </form>
  );
}
