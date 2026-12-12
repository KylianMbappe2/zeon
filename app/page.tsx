"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { BusEvent } from "@/src/core/bus";
import { reduceEvents } from "@/src/view/view-state";
import { AgentNetwork } from "./components/AgentNetwork";
import { ApprovalCard } from "./components/ApprovalCard";
import { Controls, type Mode } from "./components/Controls";
import { NegotiationTable } from "./components/NegotiationTable";
import { SummaryPanel } from "./components/SummaryPanel";
import { Timeline } from "./components/Timeline";
import { Workflow } from "./components/Workflow";
import { Landmark, ShieldX } from "lucide-react";

export default function Home() {
  const [mode, setMode] = useState<Mode>("live");
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const source = useRef<EventSource | null>(null);
  const view = useMemo(() => reduceEvents(events), [events]);
  // Before the first run, show the recorded cast so the network is never a row of blank robots.
  const [cast, setCast] = useState<BusEvent[]>([]);
  const agents = useMemo(() => (events.length ? view.agents : reduceEvents(cast).agents), [events.length, view.agents, cast]);

  useEffect(() => () => source.current?.close(), []);
  useEffect(() => {
    fetch("/api/cast")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCast)
      .catch(() => {}); // no cast: the network just waits for Iniciar
  }, []);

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

  return (
    <main className="mx-auto flex min-h-screen max-w-[1600px] flex-col px-6 lg:h-screen lg:px-10">
      <header className="flex flex-wrap items-center justify-between gap-6 border-b border-line py-6">
        <div className="flex items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface">
            <Landmark aria-hidden className="size-5" />
          </span>
          <div>
          <h1 className="text-2xl font-medium tracking-[0.32em] uppercase">Embajada</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-3">La barrera neutral que te protege y negocia por ti, uses el agente que uses.</p>
          </div>
        </div>
        <Controls mode={mode} running={running} onMode={setMode} onStart={start} />
      </header>
      {notice && (
        <p role="alert" className="mt-4 rounded-lg border border-signal px-4 py-3 text-sm text-signal">
          {notice}
        </p>
      )}
      <div className="shrink-0 border-b border-line py-4">
        <Workflow steps={view.steps} agents={agents} />
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-[auto] divide-y divide-line lg:grid-cols-[400px_1fr_360px] lg:grid-rows-1 lg:divide-x lg:divide-y-0">
        <section aria-labelledby="agents-title" className="min-h-0 overflow-y-auto py-6 lg:pr-8">
          <h2 id="agents-title" className="mb-4 label-caps text-ink-3">
            Agentes
          </h2>
          <AgentNetwork agents={agents} link={view.link} pulse={view.timeline.length} />
        </section>
        <section aria-labelledby="timeline-title" className="relative min-h-0 overflow-y-auto py-6 lg:px-8">
          <h2 id="timeline-title" className="mb-4 label-caps text-ink-3">
            Quién habla con quién {view.blockedCount > 0 && <span className="ml-2 inline-flex items-center gap-1.5 text-signal">· <ShieldX aria-hidden className="size-3.5" /> {view.blockedCount} {view.blockedCount === 1 ? "bloqueado" : "bloqueados"}</span>}
          </h2>
          <Timeline items={view.timeline} agents={view.agents} />
        </section>
        <section aria-labelledby="you-title" className="flex min-h-0 flex-col gap-6 overflow-y-auto py-6 lg:pl-8">
          <h2 id="you-title" className="-mb-2 label-caps text-ink-3">
            Tú
          </h2>
          <NegotiationTable n={view.negotiation} />
          {view.pendingApproval ? (
            <ApprovalCard approval={view.pendingApproval} replay={mode === "replay"} onAnswer={answer} />
          ) : (
            !view.summary && <p className="text-sm leading-relaxed text-ink-2">Tu embajada actúa sola cuando está segura. Si hace falta, te preguntará aquí.</p>
          )}
          {view.summary && <SummaryPanel summary={view.summary} blocked={view.blockedCount} />}
        </section>
      </div>
    </main>
  );
}
