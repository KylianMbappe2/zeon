export function SummaryPanel({ summary, blocked }: { summary: string; blocked: number }) {
  return (
    <section className="shrink-0 rounded-xl border border-line-strong p-5" aria-labelledby="summary-title">
      <h3 id="summary-title" className="label-caps text-ink-3">
        📜 Bitácora del notario
      </h3>
      <p className="mt-4 text-xl leading-snug">{summary}</p>
      <p className="mt-5 border-t border-line pt-3 font-mono text-xs text-ink-2">🛂 {blocked} {blocked === 1 ? "intento bloqueado" : "intentos bloqueados"} en la puerta.</p>
    </section>
  );
}
