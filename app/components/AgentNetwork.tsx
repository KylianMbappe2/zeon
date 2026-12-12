import { Landmark, ShieldX } from "lucide-react";
import type { AgentView, ViewState } from "@/src/view/view-state";
import { ROLE, VENDOR_NAME, VendorIcon } from "./icons";

// Six agents on a ring around the embassy (percentages of a square box): yours on top, friends right,
// the restaurant below, and the two intruders on the left, where the embassy stops them.
const SPOTS: { id: string; x: number; y: number }[] = [
  { id: "ana", x: 50, y: 11 },
  { id: "luis", x: 86, y: 31 },
  { id: "sofi", x: 86, y: 69 },
  { id: "taqueria", x: 50, y: 89 },
  { id: "impostor", x: 14, y: 69 },
  { id: "promo", x: 14, y: 31 },
];
const C = 50;

function Edge({ from, to, tone }: { from: { x: number; y: number }; to: { x: number; y: number }; tone: "idle" | "live" | "blocked" }) {
  const style = tone === "idle" ? "stroke-line-strong" : tone === "blocked" ? "stroke-signal flow-line" : "stroke-ink flow-line";
  return <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={tone === "idle" ? 0.4 : 0.7} className={style} />;
}

/** Every agent talks only through the embassy in the middle; the latest message pulses along its two edges. */
export function AgentNetwork({ agents, link, pulse }: { agents: Record<string, AgentView>; link: ViewState["link"]; pulse: number }) {
  const at = (id: string) => SPOTS.find((s) => s.id === id);
  const from = link && at(link.from);
  const to = link && at(link.to);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[360px] rounded-full bg-[radial-gradient(circle_at_center,rgb(255_255_255/0.07),transparent_62%)]">
        <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full">
          {SPOTS.map((s) => (
            <Edge key={s.id} from={s} to={{ x: C, y: C }} tone="idle" />
          ))}
          {from && <Edge key={`in-${pulse}`} from={from} to={{ x: C, y: C }} tone={link.blocked ? "blocked" : "live"} />}
          {to && !link.blocked && <Edge key={`out-${pulse}`} from={{ x: C, y: C }} to={to} tone="live" />}
        </svg>

        <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <div
            className={`relative grid size-16 place-items-center rounded-2xl border bg-surface transition-colors duration-300 ${link?.blocked ? "border-signal text-signal" : link ? "border-ink text-ink" : "border-line-strong text-ink-2"}`}
          >
            <Landmark aria-hidden className="size-7" />
            {link?.blocked && (
              <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-signal text-bg">
                <ShieldX aria-hidden className="size-3.5" />
              </span>
            )}
          </div>
          <span className="mt-1.5 text-xs font-medium tracking-wide">Embajada</span>
        </div>

        <ul aria-label="Agentes conectados">
          {SPOTS.map((s) => {
            const a = agents[s.id];
            const thinking = a?.status === "thinking";
            const blocked = link?.blocked && link.from === s.id;
            const lit = blocked || thinking || link?.from === s.id || (!link?.blocked && link?.to === s.id);
            const vendor = a ? (a.vendor === "langgraph" ? "LangGraph" : VENDOR_NAME[a.vendor]) : "";
            const role = ROLE[s.id].toLowerCase();
            const note = a?.simulated ? "simulado" : a?.usedFallback ? "respaldo" : "";
            return (
              <li
                key={s.id}
                aria-label={`${role}${vendor ? `, ${vendor}` : ""}${note ? `, ${note}` : ""}${thinking ? ", pensando" : ""}`}
                style={{ left: `${s.x}%`, top: `${s.y}%` }}
                className="absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center"
              >
                <div
                  className={`grid size-12 place-items-center rounded-2xl border bg-surface transition-all duration-300 ${a?.simulated ? "border-dashed" : ""} ${blocked ? "border-signal text-signal" : lit ? "border-ink text-ink shadow-[0_0_0_4px_rgb(255_255_255/0.08)]" : "border-line-strong text-ink-2"}`}
                >
                  <VendorIcon vendor={a?.vendor} className="size-6" />
                </div>
                <span className="mt-1 flex min-h-5 items-center gap-1 text-sm leading-tight font-medium">
                  {vendor}
                  {thinking && <span aria-hidden className="size-1.5 rounded-full bg-ink motion-safe:animate-pulse" />}
                </span>
                <span className="font-mono text-[11px] text-ink-3">{note ? `${role} · ${note}` : role}</span>
              </li>
            );
          })}
        </ul>
    </div>
  );
}
