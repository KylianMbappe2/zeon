import { BadgeCheck } from "lucide-react";
import type { ViewState } from "@/src/view/view-state";

export function NegotiationTable({ n, name }: { n: ViewState["negotiation"]; name: string }) {
  if (n.asked === undefined) return null;
  const rows: { label: string; value: number; note?: string; strong?: boolean }[] = [{ label: `${name} pide`, value: n.asked }];
  if (n.limit !== undefined) rows.push({ label: "Tu límite", value: n.limit, note: "solo lo ve Ana" });
  for (const o of n.offers) rows.push({ label: "Ana ofrece", value: o });
  if (n.agreed !== undefined) rows.push({ label: "Acuerdo", value: n.agreed, note: n.verified ? "verificado" : undefined, strong: true });
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section aria-labelledby="mesa-title" className="rounded-xl border border-line bg-surface p-4">
      <h3 id="mesa-title" className="mb-3 label-caps text-ink-3">
        Mesa de negociación
      </h3>
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={i}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={r.strong ? "font-medium text-ink" : "text-ink-2"}>
                {r.label}
                {r.note && (
                  <span className="ml-2 inline-flex items-center gap-1 font-mono text-xs text-ink-3">
                    {r.note === "verificado" && <BadgeCheck aria-hidden className="size-3.5" />}
                    {r.note}
                  </span>
                )}
              </span>
              <span className="font-mono text-ink">${r.value}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className={`h-full ${r.strong ? "bg-ink" : "bg-ink-3"}`} style={{ width: `${(r.value / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
