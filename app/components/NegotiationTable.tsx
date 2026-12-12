import { BadgeCheck } from "lucide-react";
import type { ViewState } from "@/src/view/view-state";

/** The price at a glance, once the restaurant names one. */
export function NegotiationTable({ n }: { n: ViewState["negotiation"] }) {
  if (n.asked === undefined) return null;
  const offer = n.offers.at(-1);
  const cells: { label: string; value: number; strong?: boolean }[] = [{ label: "Restaurante pide", value: n.asked }];
  if (n.limit !== undefined) cells.push({ label: "Tu límite · solo tú", value: n.limit });
  if (offer !== undefined) cells.push({ label: "Tu agente ofrece", value: offer });
  if (n.agreed !== undefined) cells.push({ label: n.verified ? "Acuerdo verificado" : "Acuerdo", value: n.agreed, strong: true });
  return (
    <section aria-labelledby="mesa-title" className="mt-4 flex justify-center">
      <h3 id="mesa-title" className="sr-only">
        Mesa de negociación
      </h3>
      <dl className="grid grid-cols-2 rounded-xl border border-line sm:flex sm:divide-x sm:divide-line">
        {cells.map((c) => (
          <div key={c.label} className="px-4 py-2 text-center">
            <dt className="flex items-center justify-center gap-1 font-mono text-[11px] whitespace-nowrap text-ink-3">
              {c.strong && n.verified && <BadgeCheck aria-hidden className="size-3" />}
              {c.label}
            </dt>
            <dd className={`font-mono text-base tabular-nums ${c.strong ? "text-ink" : "text-ink-2"}`}>${c.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
