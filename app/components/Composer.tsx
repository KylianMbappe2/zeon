import { ArrowUp } from "lucide-react";

export type Mode = "live" | "replay";

/** The demo's one request, the mode, and the send button, like a chat box. */
export function Composer({ request, mode, running, onMode, onStart }: { request?: string; mode: Mode; running: boolean; onMode: (m: Mode) => void; onStart: () => void }) {
  return (
    <div className="rounded-2xl border border-line-strong bg-surface p-3">
      <p className="min-h-6 px-2 pt-1 text-[15px] text-ink-2">
        <span className="sr-only">Tu pedido: </span>
        {request}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <fieldset className="flex rounded-lg border border-line p-0.5 disabled:opacity-60" disabled={running}>
          <legend className="sr-only">Modo</legend>
          {(["live", "replay"] as const).map((m) => (
            <label key={m} className={`cursor-pointer rounded-md px-3 py-1.5 text-xs has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${mode === m ? "bg-line-strong text-ink" : "text-ink-3 hover:text-ink"}`}>
              <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => onMode(m)} className="sr-only" />
              {m === "live" ? "En vivo" : "Repetición"}
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          onClick={onStart}
          disabled={running}
          className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-sm font-medium text-bg enabled:hover:bg-ink-2 disabled:bg-line disabled:text-ink-3"
        >
          {running ? "Corriendo…" : "Iniciar"}
          <ArrowUp aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
