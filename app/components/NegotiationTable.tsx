import { BadgeCheck } from "lucide-react";
import { money } from "@/src/core/money";
import type { ViewState } from "@/src/view/view-state";

/** The price at a glance, once Muse picks an offer. */
export function NegotiationTable({ n }: { n: ViewState["negotiation"] }) {
  if (n.asked === undefined) return null;
  const offer = n.offers.at(-1);
  const cells: { label: string; value: number; strong?: boolean }[] = [{ label: "Tienda pide", value: n.asked }];
  if (n.limit !== undefined) cells.push({ label: "Tu límite · solo tú", value: n.limit });
  if (offer !== undefined) cells.push({ label: "Neo ofrece", value: offer });
  if (n.agreed !== undefined) cells.push({ label: n.verified ? "Verificado" : "Acuerdo", value: n.agreed, strong: true });
  return (
    <section aria-labelledby="mesa-title" className="enter mt-3 flex justify-center">
      <h3 id="mesa-title" className="sr-only">
        Mesa de negociación
      </h3>
      <dl className="card grid grid-cols-2 px-2 sm:flex sm:divide-x sm:divide-line">
        {cells.map((c) => (
          <div key={c.label} className="px-5 py-2 text-center">
            <dt className={`flex items-center justify-center gap-1 text-xs whitespace-nowrap ${c.strong ? "text-green" : "text-ink-3"}`}>
              {c.strong && n.verified && <BadgeCheck aria-hidden className="size-3.5" />}
              {c.label}
            </dt>
            <dd className={`text-[17px] font-semibold tabular-nums ${c.strong ? "text-green" : ""}`}>{money(c.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
