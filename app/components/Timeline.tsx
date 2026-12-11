"use client";

import { useEffect, useRef } from "react";
import type { AgentView, Tone, TimelineItem } from "@/src/view/view-state";
import { DecisionChip } from "./DecisionChip";

const TONE: Record<Tone, string> = {
  propose: "border-line bg-surface",
  counter: "border-line bg-surface",
  accept: "border-line-strong bg-surface",
  reject: "border-dashed border-signal/60",
  blocked: "border-signal bg-signal/5",
  info: "border-line-strong bg-surface",
  thought: "border-transparent",
};
const SPECIALIST: Record<string, string> = {
  negociador: "🤝 Negociador",
  coordinador: "📅 Coordinador",
  verificador: "✅ Verificador",
  ninguno: "Sin especialista",
};

export function Timeline({ items, agents }: { items: TimelineItem[]; agents: Record<string, AgentView> }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); // returns a Promise in recent Chrome: keep it out of the cleanup slot
  }, [items.length]);
  const name = (id: string) => agents[id]?.owner ?? id;

  if (items.length === 0) {
    return <p className="rounded-xl border border-dashed border-line-strong px-6 py-16 text-center text-sm text-ink-2">Pulsa Iniciar para ver a los agentes negociar.</p>;
  }
  return (
    <ol className="space-y-2" aria-live="polite" aria-label="Línea de tiempo">
      {items.map((it, i) => (
        <li key={it.seq} ref={i === items.length - 1 ? end : undefined} className={`rounded-xl border px-4 py-3 ${TONE[it.tone]}`}>
          <div className="flex items-center gap-2 font-mono text-xs tracking-wider text-ink-3 uppercase">
            <span aria-hidden>{it.icon}</span>
            <span className="text-ink">{name(it.from)}</span>
            {it.to && (
              <>
                <span aria-hidden>→</span>
                <span className="sr-only">a</span>
                <span className="text-ink">{name(it.to)}</span>
              </>
            )}
            {it.specialist && <span className="ml-auto rounded-full border border-line px-2.5 py-0.5 text-ink-2">{SPECIALIST[it.specialist] ?? it.specialist}</span>}
          </div>
          <p className={it.tone === "thought" ? "mt-2 text-sm text-ink-3 italic" : "mt-2 text-base"}>
            {it.tone === "blocked" && <span className="label-caps mr-3 inline-block rounded-md border border-signal px-1.5 py-0.5 font-bold text-signal">DENEGADO</span>}
            {it.tone === "blocked" && " "}
            {it.title}
          </p>
          {it.detail && <p className={`mt-1 text-sm ${it.tone === "blocked" ? "text-signal" : it.tone === "thought" ? "text-ink-3 italic" : "text-ink-2"}`}>{it.detail}</p>}
          {it.decision && <DecisionChip decision={it.decision} />}
        </li>
      ))}
    </ol>
  );
}
