import { ArrowUp } from "lucide-react";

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

/** The demo's one request and the send button, like a message bar. */
export function Composer({ request, running, onStart }: { request?: string; running: boolean; onStart: () => void }) {
  return (
    <div className="glass flex items-center gap-3 rounded-[28px] py-2 pr-2 pl-5">
      <p className="min-h-6 min-w-0 flex-1 text-[15px] leading-snug">
        <span className="sr-only">Tu pedido: </span>
        {request}
      </p>
      <button
        type="button"
        onClick={onStart}
        disabled={running}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-blue px-5 py-2.5 text-[15px] font-medium text-white transition-transform enabled:hover:brightness-110 enabled:active:scale-95 disabled:bg-fill disabled:text-ink-3"
      >
        {running ? "Corriendo…" : "Iniciar"}
        <ArrowUp aria-hidden className="size-4" strokeWidth={2.5} />
      </button>
    </div>
  );
}
