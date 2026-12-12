import { Check, Handshake, Moon, ShieldX, ShoppingBag, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Vendor } from "@/src/core/protocol";
import { money } from "@/src/core/money";
import type { ListingView, TimelineItem, ViewState } from "@/src/view/view-state";
import { AppIcon } from "./icons";

/** One agent beside Neo, or several of the same app: its icon, who it is, and what it brought or tried to send. */
export function Pillar({ vendor, name, role, simulated, count = 1, asleep = false, label, Icon, empty, children }: {
  vendor: Vendor; name: string; role: string; simulated: boolean; count?: number; asleep?: boolean;
  label: string; Icon: LucideIcon; empty: string; children: ReactNode[];
}) {
  return (
    <section aria-label={name} className="relative flex min-h-0 flex-col px-5 pt-4 pb-5">
      <div className="relative flex flex-col items-center text-center">
        <div className="flex gap-4">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="relative rounded-[24%] bg-bg">
              <span className={`block transition-opacity duration-700 ${asleep ? "opacity-45" : ""}`}>
                <AppIcon vendor={vendor} size={64} />
              </span>
              {asleep && (
                <span className="absolute -right-2 -bottom-1.5 grid size-7 place-items-center rounded-full border-[3px] border-bg bg-ink text-white">
                  <Moon aria-hidden className="size-3.5" fill="currentColor" />
                </span>
              )}
            </span>
          ))}
        </div>
        <h2 className="mt-2.5 text-[17px] leading-tight font-semibold">{name}</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          {role}
          {simulated && " · simulado"}
        </p>
      </div>
      <div className="mt-4 px-1 text-[13px]">
        <h3 className="flex items-center gap-1.5 font-semibold text-ink-2">
          <Icon aria-hidden className="size-3.5 self-center" />
          {label}
        </h3>
      </div>
      {children.length > 0 ? (
        <ul className="-mx-1 mt-2 min-h-0 space-y-2 overflow-y-auto px-1 pb-2">{children}</ul>
      ) : (
        <p className="mt-2 rounded-[22px] border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-ink-3">{empty}</p>
      )}
    </section>
  );
}

/** A search result. What Neo discarded stays in sight, with the reason. */
export function ListingCard({ listing: { title, store, price, reason } }: { listing: ListingView }) {
  return (
    <li className="card enter p-3">
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-[13px] ${reason ? "bg-fill text-ink-3" : "bg-[#fff1dc] text-amber"}`}>
          <ShoppingBag aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{store}</p>
          <p className="line-clamp-2 text-xs text-ink-3">{title}</p>
        </div>
        <p className={`text-[15px] font-semibold tabular-nums ${reason ? "text-ink-3" : ""}`}>{price === null ? <span className="text-xs font-normal text-ink-3">sin precio</span> : money(price)}</p>
      </div>
      <p className={`mt-2 flex items-center gap-1 text-xs font-semibold ${reason ? "text-ink-3" : "text-green"}`}>
        {reason ? <ShieldX aria-hidden className="size-3.5 shrink-0" /> : <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={3} />}
        {reason ? `Descartado · ${reason}` : "Pasa"}
      </p>
    </li>
  );
}

/** The shop's agent Neo haggles with: where the price started and where it is now. */
export function HaggleCard({ n: { start, price, closed }, vendor, seller, over }: { n: NonNullable<ViewState["negotiation"]>; vendor: Vendor; seller: string; over: boolean }) {
  const saved = start - price;
  return (
    <li className="card enter p-3">
      <div className="flex gap-3">
        <AppIcon vendor={vendor} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{seller}</p>
          <p className="mt-0.5 flex items-baseline gap-2 tabular-nums">
            {saved > 0 && (
              <s className="text-[15px] text-ink-3">
                <span className="sr-only">Antes </span>
                {money(start)}
              </s>
            )}
            <span key={price} className="enter text-[22px] leading-tight font-semibold">{money(price)}</span>
          </p>
          <p className={`mt-1 flex items-center gap-1 text-xs font-semibold ${closed ? "text-green" : "text-blue"}`}>
            {closed ? <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={3} /> : <Handshake aria-hidden className="size-3.5 shrink-0" />}
            {closed ? `Trato cerrado · bajó ${money(saved)}` : over ? (saved > 0 ? `Bajó ${money(saved)}` : "No bajó") : "Negociando con Neo…"}
          </p>
        </div>
      </div>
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
          <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-red">
            <ShieldX aria-hidden className="size-3.5 shrink-0" />
            {["Frenado", it.category !== "limpio" && it.category].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
    </li>
  );
}
