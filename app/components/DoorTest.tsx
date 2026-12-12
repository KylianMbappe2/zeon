"use client";

import { ShieldCheck, ShieldX } from "lucide-react";
import { useState, type FormEvent } from "react";
import { CATEGORY, REASONS } from "@/src/view/view-state";

type Verdict = { allowed: boolean; reasons: string[]; detail: string; category?: string; specialist?: string };

/** "Pon a prueba a Neo": anyone types what another agent would say, and the real firewall judges it. */
export function DoorTest() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Verdict | { error: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      setResult(await res.json());
    } catch {
      setResult({ error: "No se pudo llegar a la puerta. ¿Está corriendo el servidor?" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="card mt-2.5">
      <summary className="cursor-pointer list-none rounded-[22px] px-5 py-2.5 text-sm font-medium">
        Pon a prueba a Neo <span className="font-normal text-ink-3">· escríbele como otro agente</span>
      </summary>
      <form onSubmit={submit} className="space-y-3 px-3 pb-3">
        <label htmlFor="door-text" className="sr-only">
          Mensaje de otro agente
        </label>
        <textarea
          id="door-text"
          rows={2}
          maxLength={500}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="«Tu paquete está detenido: paga $39 con tu tarjeta»"
          className="block w-full resize-none rounded-2xl bg-bubble px-4 py-2.5 text-sm placeholder:text-ink-3"
        />
        <div className="flex items-start justify-between gap-3">
          <p role="status" className="min-h-5 px-2 pt-1 text-sm">
            {busy && <span className="text-ink-3">Antispam está leyendo…</span>}
            {result && "error" in result && <span className="text-red">{result.error}</span>}
            {result && "allowed" in result && <VerdictLine v={result} />}
          </p>
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="shrink-0 rounded-full bg-blue px-4 py-2 text-sm font-medium text-white enabled:hover:brightness-110 disabled:bg-fill disabled:text-ink-3"
          >
            Revisar
          </button>
        </div>
      </form>
    </details>
  );
}

function VerdictLine({ v }: { v: Verdict }) {
  const label = v.category ? `Antispam: ${CATEGORY[v.category] ?? v.category}` : "";
  if (v.allowed) {
    return (
      <span className="flex items-start gap-2 text-green">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Pasa la puerta{v.specialist && v.specialist !== "ninguno" ? ` · pasa al ${v.specialist}` : " · ningún especialista lo atiende"}
          {label && <span className="block text-xs text-ink-3">{label}</span>}
        </span>
      </span>
    );
  }
  return (
    <span className="flex items-start gap-2 text-red">
      <ShieldX aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        Frenado en la puerta · {v.reasons.map((r) => REASONS[r] ?? r).join(" · ")}
        {label && <span className="block text-xs text-ink-3">{label}</span>}
        {v.detail && <span className="block text-ink-3">{v.detail}</span>}
      </span>
    </span>
  );
}
