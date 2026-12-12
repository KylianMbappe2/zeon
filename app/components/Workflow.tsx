import { Check, ChevronRight, User } from "lucide-react";
import type { AgentView, Step } from "@/src/view/view-state";
import { ICON, VENDOR_NAME, VendorIcon } from "./icons";

function cardClass(p: Step) {
  if (p.status === "now") return p.alert ? "border-signal bg-signal/10 text-ink" : "border-ink bg-surface text-ink";
  if (p.status === "done") return "border-line-strong bg-surface text-ink";
  return "border-line text-ink-3";
}

/** One participant as a logo only: you (a person icon) or an agent's vendor; the name lives in the tooltip. */
function Who({ id, agent }: { id: string; agent?: AgentView }) {
  const label = id === "tu" ? "Tú" : agent ? `${VENDOR_NAME[agent.vendor]}${agent.simulated ? " (simulado)" : ""}` : "agente";
  const active = agent?.status === "thinking";
  return (
    <span
      title={label}
      className={`grid size-6 place-items-center rounded-full border ${agent?.simulated ? "border-dashed" : ""} ${active ? "border-ink text-ink" : "border-line text-ink-2"}`}
    >
      {id === "tu" ? <User aria-hidden className="size-3.5" /> : <VendorIcon vendor={agent?.vendor} className="size-3.5" />}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** The dinner as a left-to-right flow: each step lights up when it starts, shows who takes part, and is ticked when done. */
export function Workflow({ steps, agents }: { steps: Step[]; agents: Record<string, AgentView> }) {
  return (
    <ol aria-label="Flujo de la cena" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {steps.map((p, i) => {
        const Icon = ICON[p.icon];
        return (
          <li key={p.id} aria-current={p.status === "now" ? "step" : undefined} className={`relative rounded-xl border px-3 py-2.5 transition-colors duration-300 ${cardClass(p)}`}>
            <div className="flex items-center gap-2 text-ink-3">
              <span className="font-mono text-xs">{i + 1}</span>
              <Icon aria-hidden className={`size-4 ${p.status === "todo" ? "" : p.alert ? "text-signal" : "text-ink"}`} />
              {p.status === "done" && (
                <span className="ml-auto text-ink-2">
                  <Check aria-hidden className="size-4" />
                  <span className="sr-only">hecho</span>
                </span>
              )}
              {p.status === "now" && <span aria-hidden className={`ml-auto size-2 rounded-full motion-safe:animate-pulse ${p.alert ? "bg-signal" : "bg-ink"}`} />}
            </div>
            <p className="mt-1.5 text-sm leading-tight font-medium">{p.title}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.who.map((id) => (
                <Who key={id} id={id} agent={id === "tu" ? undefined : agents[id]} />
              ))}
            </div>
            {i < steps.length - 1 && <ChevronRight aria-hidden className="absolute top-1/2 -right-3 z-10 hidden size-3 -translate-y-1/2 text-ink-3 lg:block" />}
          </li>
        );
      })}
    </ol>
  );
}
