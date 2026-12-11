export type Mode = "live" | "replay";

export function Controls({ mode, running, onMode, onStart }: { mode: Mode; running: boolean; onMode: (m: Mode) => void; onStart: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <fieldset className="flex rounded-md border border-line-strong p-0.5" disabled={running}>
        <legend className="sr-only">Modo</legend>
        {(["live", "replay"] as const).map((m) => (
          <label key={m} className={`cursor-pointer rounded px-3 py-1.5 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-navy ${mode === m ? "bg-navy text-sheet" : "text-ink-2"}`}>
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => onMode(m)} className="sr-only" />
            {m === "live" ? "En vivo" : "Repetición"}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-sm text-ink-2">
        Autonomía
        {/* shortcut: autonomía fija en 0.5 (solo visual), upgrade si sobra tiempo */}
        <input type="range" min={0} max={1} step={0.1} value={0.5} disabled readOnly className="w-24 accent-navy" />
        <span className="font-mono">0.5</span>
      </label>
      <button
        type="button"
        onClick={onStart}
        disabled={running}
        className="rounded-md bg-navy px-5 py-2 font-medium text-sheet hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-60"
      >
        {running ? "Corriendo…" : "Iniciar"}
      </button>
    </div>
  );
}
