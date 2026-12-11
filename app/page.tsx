"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { BusEvent } from "@/src/core/bus";
import { reduceEvents } from "@/src/view/view-state";
import { AgentCard } from "./components/AgentCard";
import { ApprovalCard } from "./components/ApprovalCard";
import { Controls, type Mode } from "./components/Controls";
import { SummaryPanel } from "./components/SummaryPanel";
import { Timeline } from "./components/Timeline";

export default function Home() {
  const [mode, setMode] = useState<Mode>("live");
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const source = useRef<EventSource | null>(null);
  const view = useMemo(() => reduceEvents(events), [events]);

  useEffect(() => () => source.current?.close(), []);

  function start() {
    source.current?.close();
    setEvents([]);
    setNotice(null);
    setRunning(true);
    const es = new EventSource(`/api/run?mode=${mode}`);
    source.current = es;
    let received = 0;
    es.onmessage = (m) => {
      received++;
      const e = JSON.parse(m.data) as BusEvent;
      setEvents((prev) => [...prev, e]);
      if (e.kind === "done" || e.kind === "error") {
        es.close();
        setRunning(false);
      }
    };
    // Close on any error: an open EventSource would reconnect and start a second run.
    es.onerror = () => {
      es.close();
      setRunning(false);
      if (received === 0) setNotice("No se pudo iniciar. ¿Ya hay una corrida en curso? Puedes usar el modo Repetición.");
    };
  }

  async function answer(approved: boolean) {
    if (!view.pendingApproval) return;
    const res = await fetch("/api/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: view.pendingApproval.id, approved }),
    });
    if (!res.ok) setNotice("No se pudo enviar tu respuesta; la embajada lo tomará como un no.");
  }

  const agents = Object.entries(view.agents);
  return (
    <main className="mx-auto flex max-w-[1600px] flex-col gap-6 p-6 lg:h-screen">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="font-serif text-4xl">Embajada</h1>
          <p className="mt-1 max-w-2xl text-ink-2">La barrera neutral que te protege y negocia por ti, uses el agente que uses.</p>
        </div>
        <Controls mode={mode} running={running} onMode={setMode} onStart={start} />
      </header>
      {notice && (
        <p role="alert" className="rounded-md border border-stamp px-4 py-2 text-stamp">
          {notice}
        </p>
      )}
      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[260px_1fr_360px]">
        <section aria-labelledby="agents-title" className="min-h-0">
          <h2 id="agents-title" className="mb-3 text-sm font-semibold tracking-wide text-ink-3 uppercase">
            Agentes
          </h2>
          {agents.length ? (
            <ul className="space-y-2">
              {agents.map(([id, a]) => (
                <AgentCard key={id} agent={a} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">Aparecerán al iniciar.</p>
          )}
        </section>
        <section aria-labelledby="timeline-title" className="min-h-0 overflow-y-auto pr-1">
          <h2 id="timeline-title" className="mb-3 text-sm font-semibold tracking-wide text-ink-3 uppercase">
            Quién habla con quién {view.blockedCount > 0 && <span className="ml-2 text-stamp normal-case">· 🛂 {view.blockedCount} bloqueado(s)</span>}
          </h2>
          <Timeline items={view.timeline} agents={view.agents} />
        </section>
        <section aria-labelledby="you-title" className="flex min-h-0 flex-col gap-4">
          <h2 id="you-title" className="text-sm font-semibold tracking-wide text-ink-3 uppercase">
            Tú (Ana)
          </h2>
          {view.pendingApproval ? (
            <ApprovalCard approval={view.pendingApproval} replay={mode === "replay"} onAnswer={answer} />
          ) : (
            !view.summary && <p className="text-ink-2">Tu embajada actúa sola cuando está segura. Si hace falta, te preguntará aquí.</p>
          )}
          {view.summary && <SummaryPanel summary={view.summary} blocked={view.blockedCount} />}
        </section>
      </div>
    </main>
  );
}
