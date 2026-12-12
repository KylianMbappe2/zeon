import { Check, ShieldX, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Vendor } from "@/src/core/protocol";
import { money } from "@/src/core/money";
import { CATEGORY, type TimelineItem } from "@/src/view/view-state";
import { AppIcon, Perfume } from "./icons";

/** One agent beside Neo: its app icon, who it is, and what it brought or tried to send. */
export function Pillar({ vendor, name, role, simulated, label, Icon, note, empty, children }: {
  vendor: Vendor; name: string; role: string; simulated: boolean;
  label: string; Icon: LucideIcon; note?: string; empty: string; children: ReactNode[];
}) {
  return (
    <section aria-label={name} className="relative flex min-h-0 flex-col px-5 pt-6 pb-5">
      <div className="relative flex flex-col items-center text-center">
        <AppIcon vendor={vendor} size={64} />
        <h2 className="mt-2.5 text-[17px] leading-tight font-semibold">{name}</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          {role}
          {simulated && " · simulado"}
        </p>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-2 px-1 text-[13px]">
        <h3 className="flex items-center gap-1.5 font-semibold text-ink-2">
          <Icon aria-hidden className="size-3.5 self-center" />
          {label}
        </h3>
        {note && <span className="text-xs text-ink-3">{note}</span>}
      </div>
      {children.length > 0 ? (
        <ul className="-mx-1 mt-2 min-h-0 space-y-2 overflow-y-auto px-1 pb-2">{children}</ul>
      ) : (
        <p className="mt-2 rounded-[22px] border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-ink-3">{empty}</p>
      )}
    </section>
  );
}

const labelOf = (it: TimelineItem) => (it.category && it.category !== "limpio" ? (CATEGORY[it.category] ?? it.category) : "");

/** One line: what kind of trick it was and, for an offer, the rule that caught it first. */
function Stopped({ it }: { it: TimelineItem }) {
  return (
    <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-red">
      <ShieldX aria-hidden className="size-3.5 shrink-0" />
      {["Frenado", labelOf(it), it.offer && it.detail?.split(" · ")[0]].filter(Boolean).join(" · ")}
    </p>
  );
}

/** A shop's answer to the search. A stopped one stays in sight, with the reason. */
export function OfferCard({ it, shop }: { it: TimelineItem; shop: string }) {
  const stopped = it.tone === "blocked";
  const { product, price, deliveryDays } = it.offer!;
  return (
    <li className="card enter p-3">
      <div className="flex items-center gap-3">
        <Perfume stopped={stopped} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{stopped && it.detail?.includes("firma") ? `Dice ser ${shop}` : shop}</p>
          <p className="truncate text-xs text-ink-3">{product}</p>
        </div>
        <p className={`text-[15px] font-semibold tabular-nums ${stopped ? "text-ink-3 line-through" : ""}`}>{money(price)}</p>
      </div>
      {stopped ? (
        <>
          <p className="mt-2 text-[13px] leading-snug text-ink-2">“{it.quote}”</p>
          <Stopped it={it} />
        </>
      ) : (
        <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-green">
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
          Pasa{deliveryDays !== undefined && ` · llega en ${deliveryDays} ${deliveryDays === 1 ? "día" : "días"}`}
        </p>
      )}
    </li>
  );
}

/** A notice a stranger's agent pushed, the way a phone would show it, had it got through. */
export function NoticeCard({ it, vendor, sender }: { it: TimelineItem; vendor: Vendor; sender: string }) {
  return (
    <li className="card enter p-3">
      <div className="flex gap-3">
        <AppIcon vendor={vendor} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{sender}</p>
          <p className="mt-0.5 text-[13px] leading-snug text-ink-2">{it.quote}</p>
          <Stopped it={it} />
        </div>
      </div>
    </li>
  );
}
