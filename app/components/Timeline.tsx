"use client";

import { useEffect, useRef } from "react";
import type { AgentView, Tone, TimelineItem } from "@/src/view/view-state";
import { DecisionChip } from "./DecisionChip";

const TONE: Record<Tone, string> = {
  propose: "border-l-navy",
  counter: "border-l-brass",
  accept: "border-l-seal",
  reject: "border-l-stamp",
  blocked: "border-l-stamp bg-stamp/5",
  info: "border-l-line-strong",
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
    return <p className="rounded-md border border-dashed border-line-strong p-6 text-ink-2">Pulsa Iniciar para ver a los agentes negociar.</p>;
  }
  return (
    <ol className="space-y-2" aria-live="polite" aria-label="Línea de tiempo">
      {items.map((it, i) => (
        <li key={it.seq} ref={i === items.length - 1 ? end : undefined} className={`rounded-r-md border border-l-4 border-line px-4 py-3 ${TONE[it.tone]}`}>
          <div className="flex items-center gap-2 text-sm text-ink-2">
            <span aria-hidden>{it.icon}</span>
            <span className="font-semibold text-ink">{name(it.from)}</span>
            {it.to && (
              <>
                <span aria-hidden>→</span>
                <span className="sr-only">a</span>
                <span className="font-semibold text-ink">{name(it.to)}</span>
              </>
            )}
            {it.specialist && <span className="ml-auto rounded-sm bg-sheet px-2 py-0.5 text-xs font-medium text-ink-2">{SPECIALIST[it.specialist] ?? it.specialist}</span>}
          </div>
          <p className="mt-1 text-base">
            {it.tone === "blocked" && <span className="mr-2 inline-block -rotate-2 rounded-sm border-2 border-stamp px-1.5 text-xs font-bold tracking-widest text-stamp">DENEGADO</span>}
            {it.tone === "blocked" && " "}
            {it.title}
          </p>
          {it.detail && <p className={`mt-0.5 text-sm ${it.tone === "blocked" ? "font-medium text-stamp" : "text-ink-2"}`}>{it.detail}</p>}
          {it.decision && <DecisionChip decision={it.decision} />}
        </li>
      ))}
    </ol>
  );
}
