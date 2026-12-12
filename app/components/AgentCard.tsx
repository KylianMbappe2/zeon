import type { AgentView } from "@/src/view/view-state";
import { VENDOR_NAME, VendorIcon } from "./icons";

const STATUS: Record<AgentView["status"], string> = { idle: "en espera", thinking: "pensando…", done: "listo" };

export function AgentCard({ agent }: { agent: AgentView }) {
  const active = agent.status === "thinking";
  return (
    <li className={`rounded-xl border px-3 py-3 transition-colors ${active ? "border-ink bg-surface" : "border-line"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-base font-medium">{agent.owner}</span>
        <span className="label-caps inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-1.5 py-0.5 whitespace-nowrap text-ink-2">
          <VendorIcon vendor={agent.vendor} className="size-3" />
          {VENDOR_NAME[agent.vendor]}
        </span>
      </div>
      <p className="mt-1 font-mono text-xs text-ink-3">
        {agent.kind === "business" ? "negocio" : "persona"} · <span className={active ? "text-ink" : ""}>{STATUS[agent.status]}</span>
        {agent.usedFallback && <span className="text-ink-2"> · usó respaldo</span>}
      </p>
    </li>
  );
}
