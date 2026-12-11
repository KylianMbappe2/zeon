export function SummaryPanel({ summary, blocked }: { summary: string; blocked: number }) {
  return (
    <section className="rounded-md border border-line p-4" aria-labelledby="summary-title">
      <h3 id="summary-title" className="text-sm font-semibold tracking-wide text-ink-3 uppercase">
        📜 Bitácora del notario
      </h3>
      <p className="mt-2 font-serif text-xl leading-snug">{summary}</p>
      <p className="mt-3 text-sm text-ink-2">🛂 {blocked} intento(s) bloqueado(s) en la puerta.</p>
    </section>
  );
}
