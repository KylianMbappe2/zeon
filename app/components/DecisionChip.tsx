import type { TimelineItem } from "@/src/view/view-state";

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Probability against threshold: the bar is the probability, the tick is the bar it must clear. */
export function DecisionChip({ decision: d }: { decision: NonNullable<TimelineItem["decision"]> }) {
  const acts = d.verdict === "act";
  const label = `${pct(d.pApprove)} · ${d.threshold === null ? "siempre pregunta" : `umbral ${pct(d.threshold)}`} → ${acts ? "actúa" : "pregunta"}`;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="relative h-1 w-40 rounded-full bg-line" role="img" aria-label={label}>
        <div className={`h-1 rounded-full ${acts ? "bg-ink" : "bg-signal"}`} style={{ width: pct(d.pApprove).replace(" ", "") }} />
        {d.threshold !== null && <div className="absolute -top-1.5 h-4 w-px bg-ink" style={{ left: pct(d.threshold).replace(" ", "") }} />}
      </div>
      <span className={`font-mono text-xs tabular-nums ${acts ? "text-ink-2" : "text-signal"}`} aria-hidden>
        {label}
      </span>
    </div>
  );
}
