"use client";

import { Check, ShieldX } from "lucide-react";
import { Children, useEffect, useRef, type ReactNode } from "react";
import { CATEGORY, type AgentView, type TimelineItem } from "@/src/view/view-state";
import { AppIcon, NeoIcon } from "./icons";

/** The run as a conversation: what you say on the right, what the agents say and think on the left, what Neo let in or stopped in between. */
export function Chat({ items, agents, working, children }: { items: TimelineItem[]; agents: Record<string, AgentView>; working?: boolean; children?: ReactNode }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // returns a Promise in recent Chrome: keep it out of the cleanup slot
  });
  const isHermes = (id: string) => agents[id]?.vendor === "hermes";
  const who = (id: string) => `${isHermes(id) ? "Hermes · " : ""}${agents[id]?.owner ?? id}${agents[id]?.usedFallback ? " · respaldo" : ""}`;

  if (items.length === 0 && Children.toArray(children).length === 0) {
    return (
      <p className="grid h-full place-content-center px-6 pt-16 pb-28 text-center text-[17px] text-ink-3">Pulsa Iniciar y tu Muse sale de compras.</p>
    );
  }
  return (
    <div className="space-y-3.5 px-5 pt-5">
      <ol aria-live="polite" aria-label="Conversación" className="space-y-3.5">
        {items.map((it) => {
          const stopped = it.tone === "blocked";
          // Hermes speaks in the chat; the other shops' answers, and anything stopped, are one line
          if (stopped || (it.offer && !isHermes(it.from))) {
            return (
              <li key={it.seq} className={`enter flex items-center justify-center gap-1.5 text-center text-xs ${stopped ? "text-red" : "text-green"}`}>
                {stopped ? <ShieldX aria-hidden className="size-3.5 shrink-0" /> : <Check aria-hidden className="size-3.5 shrink-0" strokeWidth={3} />}
                {stopped ? `Neo frenó ${it.offer ? `una oferta falsa de ${agents[it.from]?.owner ?? it.from}` : `un aviso de ${who(it.from)}`}${it.category ? ` · ${CATEGORY[it.category] ?? it.category}` : ""}` : `Neo dejó pasar a ${who(it.from)}`}
              </li>
            );
          }
          if (it.from === "tu") {
            return (
              <li key={it.seq} className="enter flex justify-end">
                <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-blue px-4 py-2 text-[15px] leading-snug text-white">
                  <span className="sr-only">Tú: </span>
                  {it.detail ?? it.title}
                </p>
              </li>
            );
          }
          return (
            <li key={it.seq} className="enter flex items-end gap-2.5">
              {it.from === "neo" ? <NeoIcon size={28} /> : <AppIcon vendor={agents[it.from]?.vendor} size={28} />}
              <div className="max-w-[86%] min-w-0">
                <p className="mb-1 px-1 text-xs text-ink-3">
                  <span className="font-medium text-ink-2">{who(it.from)}</span>
                  {it.subagent && ` · ${it.subagent}`}
                  {it.to ? ` → ${who(it.to)}` : it.tone === "thought" && " · piensa"}
                </p>
                {it.tone === "thought" ? (
                  <p className="rounded-[20px] rounded-bl-md border border-line px-4 py-2 text-sm leading-snug text-ink-3 italic">{it.detail}</p>
                ) : (
                  <div className="rounded-[20px] rounded-bl-md bg-bubble px-4 py-2">
                    <p className={`text-[15px] leading-snug ${it.tone === "reject" ? "text-red" : ""}`}>{it.title}</p>
                    {it.detail && <p className="mt-0.5 text-sm leading-snug text-ink-2">{it.detail}</p>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {children}
      {working && (
        // live calls can leave a few quiet seconds: show Neo is still on it
        <p role="status" className="flex items-center gap-2 pl-1 text-xs text-ink-3">
          <span aria-hidden className="flex gap-1 rounded-full bg-bubble px-3 py-2.5">
            {[0, 150, 300].map((d) => (
              <span key={d} className="size-1.5 rounded-full bg-ink-3 motion-safe:animate-pulse" style={{ animationDelay: `${d}ms` }} />
            ))}
          </span>
          Neo está trabajando…
        </p>
      )}
      <div ref={end} className="h-24" />
    </div>
  );
}
