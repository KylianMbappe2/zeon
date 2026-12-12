"use client";

import { ArrowUpRight, Link2, ShieldX } from "lucide-react";
import { Children, useEffect, useRef, type ReactNode } from "react";
import { money } from "@/src/core/money";
import type { AgentView, TimelineItem } from "@/src/view/view-state";
import { AppIcon, NeoIcon } from "./icons";

/** The run as a conversation: what you say on the right, what the agents say and think on the left, what Neo let in or stopped in between. */
export function Chat({ items, agents, working, children }: { items: TimelineItem[]; agents: Record<string, AgentView>; working?: string | false; children?: ReactNode }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // returns a Promise in recent Chrome: keep it out of the cleanup slot
  });
  const who = (id: string) => `${agents[id]?.vendor === "hermes" ? `Hermes · ${agents[id].owner}` : (agents[id]?.owner ?? id)}${agents[id]?.usedFallback ? " · respaldo" : ""}`;

  if (items.length === 0 && Children.toArray(children).length === 0) {
    return (
      <p className="grid h-full place-content-center px-6 pt-16 pb-28 text-center text-[17px] text-ink-3">Pídele algo a tu Muse. Neo te trae el link limpio.</p>
    );
  }
  return (
    <div className="space-y-3.5 px-5 pt-5">
      <ol aria-live="polite" aria-label="Conversación" className="space-y-3.5">
        {items.map((it) => {
          if (it.tone === "blocked") {
            return (
              <li key={it.seq} className="enter flex items-center justify-center gap-1.5 text-center text-xs text-red">
                <ShieldX aria-hidden className="size-3.5 shrink-0" />
                Neo frenó un aviso de {who(it.from)}
                {it.category && it.category !== "limpio" && ` · ${it.category}`}
              </li>
            );
          }
          if (it.from === "tu") {
            return (
              <li key={it.seq} className="enter flex justify-end">
                <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-blue px-4 py-2 text-[15px] leading-snug text-white">
                  <span className="sr-only">Tú: </span>
                  {it.title}
                </p>
              </li>
            );
          }
          return (
            <li key={it.seq} className="enter flex items-end gap-2.5">
              {it.from === "neo" ? <NeoIcon size={28} /> : <AppIcon vendor={agents[it.from]?.vendor} size={28} />}
              <div className="max-w-[86%] min-w-0">
                {it.title && <p className="mb-1 px-1 text-xs text-ink-3">
                  <span className="font-medium text-ink-2">{who(it.from)}</span>
                  {it.to ? ` → ${who(it.to)}` : it.tone === "thought" && " · piensa"}
                </p>}
                {it.tone === "thought" ? (
                  <p className="rounded-[20px] rounded-bl-md border border-line px-4 py-2 text-sm leading-snug text-ink-3 italic">{it.title}</p>
                ) : it.title && (
                  <div className="w-fit rounded-[20px] rounded-bl-md bg-bubble px-4 py-2">
                    <p className={`text-[15px] leading-snug ${it.tone === "reject" ? "text-red" : ""}`}>{it.title}</p>
                    {it.detail && <p className="mt-0.5 text-sm leading-snug text-ink-2">{it.detail}</p>}
                  </div>
                )}
                {it.link && <LinkCard link={it.link} />}
              </div>
            </li>
          );
        })}
      </ol>
      {children}
      {working && (
        // live calls can leave a few quiet seconds: say what is going on
        <p role="status" className="flex items-center gap-2 pl-1 text-xs text-ink-3">
          <span aria-hidden className="flex gap-1 rounded-full bg-bubble px-3 py-2.5">
            {[0, 150, 300].map((d) => (
              <span key={d} className="size-1.5 rounded-full bg-ink-3 motion-safe:animate-pulse" style={{ animationDelay: `${d}ms` }} />
            ))}
          </span>
          {working}
        </p>
      )}
      <div ref={end} className="h-24" />
    </div>
  );
}

/** What you asked for: the real page, without trackers, opened by you. */
function LinkCard({ link: { title, store, price, url } }: { link: NonNullable<TimelineItem["link"]> }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-3 not-first:mt-2 transition-transform hover:brightness-[0.98] active:scale-[0.99]">
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blue text-white">
        <Link2 aria-hidden className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] leading-snug font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs text-ink-3">{new URL(url).hostname.replace(/^www\./, "")} · {price === null ? "precio por confirmar" : `${money(price)} visto en el buscador`}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-fill px-3 py-1.5 text-[13px] font-medium text-blue">
        <span className="max-sm:sr-only">Abrir</span>
        <span className="sr-only"> en {store}</span>
        <ArrowUpRight aria-hidden className="size-3.5" strokeWidth={2.5} />
      </span>
    </a>
  );
}
