import type { TimelineItem } from "@/src/view/view-state";

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Probability against threshold: the bar is the probability, the tick is the bar it must clear. */
export function DecisionChip({ decision: d }: { decision: NonNullable<TimelineItem["decision"]> }) {
  const acts = d.verdict === "act";
  const label = `${pct(d.pApprove)} · ${d.threshold === null ? "siempre pregunta" : `umbral ${pct(d.threshold)}`} → ${acts ? "actúa" : "pregunta"}`;
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className="relative h-2 w-32 rounded-full bg-line" role="img" aria-label={label}>
        <div className={`h-2 rounded-full ${acts ? "bg-seal" : "bg-brass"}`} style={{ width: pct(d.pApprove).replace(" ", "") }} />
        {d.threshold !== null && <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: pct(d.threshold).replace(" ", "") }} />}
      </div>
      <span className={`font-mono text-sm ${acts ? "text-seal" : "text-brass"}`} aria-hidden>
        {label}
      </span>
    </div>
  );
}
