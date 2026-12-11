import type { Step } from "@/src/view/view-state";

function cardClass(p: Step) {
  if (p.status === "now") return p.alert ? "border-signal bg-signal/10 text-ink" : "border-ink bg-surface text-ink";
  if (p.status === "done") return "border-line-strong bg-surface text-ink";
  return "border-line text-ink-3";
}

/** The dinner as a left-to-right flow: each step lights up when it starts and shows its result when done. */
export function Workflow({ steps }: { steps: Step[] }) {
  return (
    <ol aria-label="Flujo de la cena" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {steps.map((p, i) => (
        <li key={p.id} aria-current={p.status === "now" ? "step" : undefined} className={`relative rounded-xl border px-3 py-2.5 transition-colors duration-300 ${cardClass(p)}`}>
          <div className="flex items-center gap-2 font-mono text-xs text-ink-3">
            <span>{i + 1}</span>
            <span aria-hidden>{p.icon}</span>
            {p.status === "done" && <span className="ml-auto text-ink-2">✓</span>}
            {p.status === "now" && <span aria-hidden className={`ml-auto size-2 rounded-full motion-safe:animate-pulse ${p.alert ? "bg-signal" : "bg-ink"}`} />}
          </div>
          <p className="mt-1 text-sm leading-tight font-medium">{p.title}</p>
          <p className={`mt-0.5 min-h-4 font-mono text-xs ${p.alert ? "text-signal" : "text-ink-2"}`}>{p.result}</p>
          {i < steps.length - 1 && (
            <span aria-hidden className="absolute top-1/2 -right-3 z-10 hidden w-3 -translate-y-1/2 text-center text-ink-3 lg:block">
              ›
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
