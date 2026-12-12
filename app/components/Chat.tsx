"use client";

import { User } from "lucide-react";
import { Children, useEffect, useRef, type ReactNode } from "react";
import type { AgentView, TimelineItem } from "@/src/view/view-state";
import { DecisionChip } from "./DecisionChip";
import { AppIcon, ROLE } from "./icons";

/** The run as a conversation: what you say on the right, what the agents say and think on the left. */
export function Chat({ items, agents, working, children }: { items: TimelineItem[]; agents: Record<string, AgentView>; working?: boolean; children?: ReactNode }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // returns a Promise in recent Chrome: keep it out of the cleanup slot
  });
  const who = (id: string) => `${ROLE[id] ?? agents[id]?.owner ?? id}${agents[id]?.usedFallback ? " · respaldo" : ""}`;

  if (items.length === 0 && Children.toArray(children).length === 0) {
    return <p className="py-20 text-center text-sm text-ink-3">Pulsa Iniciar y tu embajada empieza a trabajar.</p>;
  }
  return (
    <div className="space-y-5 py-6">
      <ol aria-live="polite" aria-label="Conversación" className="space-y-5">
        {items.map((it) =>
          it.from === "tu" ? (
            <li key={it.seq} className="flex justify-end gap-3">
              <p className="max-w-[85%] rounded-2xl rounded-br-md border border-line bg-surface px-4 py-2.5 text-[15px] leading-relaxed">
                <span className="sr-only">Tú: </span>
                {it.detail ?? it.title}
              </p>
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2">
                <User aria-hidden className="size-3.5" />
              </span>
            </li>
          ) : (
            <li key={it.seq} className="flex gap-3">
              <AppIcon vendor={agents[it.from]?.vendor} size={28} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-ink-3">
                  <span className="text-ink-2">{it.subagent ? `Subagente ${it.subagent}` : who(it.from)}</span>
                  {it.to ? <> → {who(it.to)}</> : it.tone === "thought" && " · piensa"}
                  {it.specialist && it.specialist !== "ninguno" && ` · generalista → ${it.specialist}`}
                </p>
                {it.tone === "thought" ? (
                  <p className="mt-1 text-sm leading-relaxed text-ink-3 italic">{it.detail}</p>
                ) : (
                  <>
                    <p className={`mt-1 text-[15px] leading-relaxed ${it.tone === "reject" ? "text-signal" : ""}`}>{it.title}</p>
                    {it.detail && <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{it.detail}</p>}
                    {it.decision && <DecisionChip decision={it.decision} />}
                  </>
                )}
              </div>
            </li>
          ),
        )}
      </ol>
      {children}
      {working && (
        // live calls can leave a few quiet seconds: show the embassy is still on it
        <p role="status" className="flex items-center gap-2 pl-10 text-xs text-ink-3">
          <span aria-hidden className="flex gap-1">
            {[0, 150, 300].map((d) => (
              <span key={d} className="size-1 rounded-full bg-ink-3 motion-safe:animate-pulse" style={{ animationDelay: `${d}ms` }} />
            ))}
          </span>
          Tu embajada está trabajando…
        </p>
      )}
      <div ref={end} />
    </div>
  );
}
