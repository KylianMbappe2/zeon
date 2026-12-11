import type { AgentView } from "@/src/view/view-state";

const VENDOR: Record<AgentView["vendor"], string> = { muse: "Muse", claude: "Claude", hermes: "Hermes", script: "Guion" };
const STATUS: Record<AgentView["status"], string> = { idle: "en espera", thinking: "actuando", done: "listo" };

export function AgentCard({ agent }: { agent: AgentView }) {
  const active = agent.status === "thinking";
  return (
    <li className={`rounded-md border px-3 py-2.5 transition-colors ${active ? "border-navy bg-sheet" : "border-line"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-serif text-lg">{agent.owner}</span>
        <span className="rounded-sm border border-line-strong px-1.5 py-px text-xs font-semibold tracking-wide text-ink-2 uppercase">
          {VENDOR[agent.vendor]}
        </span>
      </div>
      <p className="mt-0.5 text-sm text-ink-3">
        {agent.kind === "business" ? "negocio" : "persona"} · <span className={active ? "font-medium text-navy" : ""}>{STATUS[agent.status]}</span>
        {agent.usedFallback && <span className="font-medium text-brass"> · usó respaldo</span>}
      </p>
    </li>
  );
}
