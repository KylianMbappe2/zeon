import type { AgentView } from "@/src/view/view-state";

const VENDOR: Record<AgentView["vendor"], string> = { muse: "Muse", claude: "Claude", hermes: "Hermes", langgraph: "LangGraph · Py", script: "Guion" };
const STATUS: Record<AgentView["status"], string> = { idle: "en espera", thinking: "pensando…", done: "listo" };

export function AgentCard({ agent }: { agent: AgentView }) {
  const active = agent.status === "thinking";
  return (
    <li className={`border-l-2 py-3 pr-1 pl-3 transition-colors ${active ? "border-l-ink bg-surface" : "border-l-transparent"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-medium">{agent.owner}</span>
        <span className="label-caps border border-line-strong px-1.5 py-0.5 text-ink-2">{VENDOR[agent.vendor]}</span>
      </div>
      <p className="mt-1 font-mono text-xs text-ink-3">
        {agent.kind === "business" ? "negocio" : "persona"} · <span className={active ? "text-ink" : ""}>{STATUS[agent.status]}</span>
        {agent.usedFallback && <span className="text-ink-2"> · usó respaldo</span>}
      </p>
    </li>
  );
}
