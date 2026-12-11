export type Mode = "live" | "replay";

export function Controls({ mode, running, onMode, onStart }: { mode: Mode; running: boolean; onMode: (m: Mode) => void; onStart: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <fieldset className="flex rounded-lg border border-line-strong p-0.5 disabled:opacity-60" disabled={running}>
        <legend className="sr-only">Modo</legend>
        {(["live", "replay"] as const).map((m) => (
          <label key={m} className={`label-caps cursor-pointer rounded-md px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${mode === m ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}>
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => onMode(m)} className="sr-only" />
            {m === "live" ? "En vivo" : "Repetición"}
          </label>
        ))}
      </fieldset>
      <label className="label-caps flex items-center gap-3 text-ink-3">
        Autonomía
        {/* shortcut: autonomía fija en 0.5 (solo visual), upgrade si sobra tiempo */}
        <input type="range" min={0} max={1} step={0.1} value={0.5} disabled readOnly className="w-24 accent-ink" />
        <span className="text-ink-2">0.5</span>
      </label>
      <button
        type="button"
        onClick={onStart}
        disabled={running}
        className="label-caps rounded-lg border border-ink bg-ink px-8 py-3 text-bg enabled:hover:bg-ink-2 disabled:border-line-strong disabled:bg-transparent disabled:text-ink-3"
      >
        {running ? "Corriendo…" : "Iniciar"}
      </button>
    </div>
  );
}
