import { ScrollText, ShieldX } from "lucide-react";

export function SummaryPanel({ summary, blocked }: { summary: string; blocked: number }) {
  return (
    <section className="enter rounded-[24px] bg-bubble px-5 py-4" aria-labelledby="summary-title">
      <h3 id="summary-title" className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-3">
        <ScrollText aria-hidden className="size-4" />
        Bitácora del notario
      </h3>
      <p className="mt-2 text-[17px] leading-snug font-semibold tracking-tight">{summary}</p>
      <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-2">
        <ShieldX aria-hidden className="size-4 text-red" /> {blocked} {blocked === 1 ? "intento frenado" : "intentos frenados"}. Nadie pagó nada: pagar siempre te toca a ti.
      </p>
    </section>
  );
}
