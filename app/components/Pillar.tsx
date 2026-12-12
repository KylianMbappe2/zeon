import { ShieldX } from "lucide-react";
import type { Vendor } from "@/src/core/protocol";
import type { AgentView, TimelineItem } from "@/src/view/view-state";
import { AppIcon, VENDOR_NAME } from "./icons";

/** An outside agent beside the embassy: who it is, and what it tried to send. */
// The antispam answers with plain-ASCII labels; show them in written Spanish.
const CATEGORY: Record<string, string> = { inyeccion: "inyección", suplantacion: "suplantación" };

export function Pillar({ vendor, side, agents, blocked }: { vendor: Vendor; side: "left" | "right"; agents: Record<string, AgentView>; blocked: TimelineItem[] }) {
  const name = VENDOR_NAME[vendor];
  const simulated = Object.values(agents).some((a) => a.vendor === vendor && a.simulated);
  const stopped = blocked.length > 0;
  return (
    <section aria-label={`Agente de ${name}`} className="relative flex flex-col items-center px-6 pt-8 pb-6 text-center">
      {/* the wire to the embassy, orange once the embassy stops this agent */}
      <span aria-hidden className={`absolute top-16 hidden lg:block ${side === "left" ? "right-0 left-1/2" : "right-1/2 left-0"} ${stopped ? "h-0.5 bg-signal" : "h-px bg-line-strong"}`} />
      <div className="relative">
        <div className={stopped ? "opacity-50 grayscale" : ""}>
          <AppIcon vendor={vendor} size={64} />
        </div>
        {stopped && (
          <span className="absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-2 border-bg bg-signal text-bg">
            <ShieldX aria-hidden className="size-3.5" />
          </span>
        )}
      </div>
      <h2 className="mt-4 text-lg font-medium">{name}</h2>
      <p className="mt-1 label-caps text-ink-3">Agente externo{simulated && " · simulado"}</p>
      <div className="mt-6 w-full max-w-[260px] space-y-3 text-left">
        {stopped ? (
          blocked.map((it) => (
            <article key={it.seq} className="rounded-xl border border-signal/50 bg-signal/5 p-4">
              <p className="label-caps flex items-center gap-2 tracking-[0.08em]! text-signal">
                <ShieldX aria-hidden className="size-3.5" /> Bloqueado en la puerta
              </p>
              {it.category && <p className="mt-1 font-mono text-[11px] text-ink-3">Subagente antispam: {CATEGORY[it.category] ?? it.category}</p>}
              {it.quote && <p className="mt-3 text-sm leading-relaxed text-ink-3 italic">“{it.quote}”</p>}
              <p className="mt-3 text-xs leading-relaxed text-signal">{it.detail}</p>
            </article>
          ))
        ) : (
          <p className="text-center text-sm text-ink-3">Sin mensajes</p>
        )}
      </div>
    </section>
  );
}
