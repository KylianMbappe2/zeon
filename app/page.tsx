"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Landmark, ShieldX } from "lucide-react";
import type { BusEvent } from "@/src/core/bus";
import type { Vendor } from "@/src/core/protocol";
import { reduceEvents, type TimelineItem } from "@/src/view/view-state";
import { ApprovalCard } from "./components/ApprovalCard";
import { Chat } from "./components/Chat";
import { Composer, type Mode } from "./components/Composer";
import { DoorTest } from "./components/DoorTest";
import { AppIcon, VENDOR_NAME } from "./components/icons";
import { NegotiationTable } from "./components/NegotiationTable";
import { Pillar } from "./components/Pillar";
import { SummaryPanel } from "./components/SummaryPanel";

// Ana's two subagents and the model each runs on (set in src/scenario/build-live.ts).
const SUBAGENTS = [
  { id: "antispam", label: "Antispam", model: "Haiku" },
  { id: "negociador", label: "Negociador", model: "Sonnet" },
] as const;

export default function Home() {
  const [mode, setMode] = useState<Mode>("live");
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const source = useRef<EventSource | null>(null);
  const view = useMemo(() => reduceEvents(events), [events]);
  // Before the first run, the recorded cast and request fill the pillars and the chat box.
  const [cast, setCast] = useState<BusEvent[]>([]);
  const castView = useMemo(() => reduceEvents(cast), [cast]);
  const agents = events.length ? view.agents : castView.agents;
  const request = castView.timeline.find((i) => i.from === "tu")?.detail;

  useEffect(() => () => source.current?.close(), []);
  useEffect(() => {
    fetch("/api/cast")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCast)
      .catch(() => {}); // no cast: the pillars just wait for Iniciar
  }, []);

  function start() {
    source.current?.close();
    setEvents([]);
    setNotice(null);
    setRunning(true);
    // ?speed=0.5 on the page slows the Repetición for a narrated presentation
    const speed = new URLSearchParams(window.location.search).get("speed");
    const es = new EventSource(`/api/run?mode=${mode}${speed ? `&speed=${encodeURIComponent(speed)}` : ""}`);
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

  // Hermes and Muse stand beside the embassy: what they tried goes to their pillar, the rest is the chat.
  const pillarOf = (i: TimelineItem): Vendor | undefined => {
    const v = agents[i.from]?.vendor;
    return i.tone === "blocked" && (v === "hermes" || v === "muse") ? v : undefined;
  };
  const stopped = (v: Vendor) => view.timeline.filter((i) => pillarOf(i) === v);
  const pending = view.pendingApproval;
  const chat = view.timeline.filter((i) => !pillarOf(i) && !(pending && i.icon === "ask" && i.from !== "tu" && i.detail === pending.question));
  const wire = (v: Vendor) => (stopped(v).length ? "h-0.5 bg-signal" : "h-px bg-line-strong");
  const ours = agents.ana?.vendor ?? "claude";
  const working = running ? view.timeline.at(-1)?.subagent : undefined;

  return (
    <main className="flex min-h-screen flex-col lg:h-screen">
      <header className="flex items-center justify-between gap-6 border-b border-line px-6 py-3 lg:px-10">
        <h1 className="label-caps text-ink">Embajada</h1>
        <p className="hidden text-sm text-ink-3 md:block">La barrera neutral que te protege y negocia por ti, uses el agente que uses.</p>
      </header>
      <div className="mx-auto grid w-full max-w-[1440px] min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_minmax(0,680px)_1fr]">
        <Pillar vendor="hermes" side="left" agents={agents} blocked={stopped("hermes")} />
        <section aria-labelledby="embassy-title" className="order-first flex min-h-0 flex-col px-6 pt-8 pb-6 lg:order-none">
          <div className="relative flex flex-col items-center text-center">
            <span aria-hidden className={`absolute top-8 -left-6 hidden w-[calc(50%+24px)] lg:block ${wire("hermes")}`} />
            <span aria-hidden className={`absolute top-8 -right-6 hidden w-[calc(50%+24px)] lg:block ${wire("muse")}`} />
            <span className="relative grid size-16 place-items-center rounded-[22%] bg-ink text-bg">
              <Landmark aria-hidden className="size-7" />
              {view.blockedCount > 0 && (
                <span className="absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-2 border-bg bg-signal text-bg">
                  <ShieldX aria-hidden className="size-3.5" />
                </span>
              )}
            </span>
            <h2 id="embassy-title" className="mt-4 text-lg font-medium">
              Tu embajada
            </h2>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <p className="flex items-center gap-2 label-caps text-ink-3">
                <AppIcon vendor={ours} size={14} />
                Firewall generalista · {VENDOR_NAME[ours]}
              </p>
              <ul aria-label="Subagentes" className="flex gap-1.5">
                {SUBAGENTS.map((a) => (
                  <li key={a.id} className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${working === a.id ? "border-ink text-ink" : "border-line text-ink-3"}`}>
                    {a.label} · {a.model}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <NegotiationTable n={view.negotiation} />
          <div className="relative min-h-0 flex-1 overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent,black_24px)]">
            <Chat items={chat} agents={agents} working={running && !pending && !view.summary}>
              {pending && <ApprovalCard approval={pending} replay={mode === "replay"} onAnswer={answer} />}
              {view.summary && <SummaryPanel summary={view.summary} blocked={view.blockedCount} />}
            </Chat>
          </div>
          {notice && (
            <p role="alert" className="mb-3 rounded-lg border border-signal px-4 py-3 text-sm text-signal">
              {notice}
            </p>
          )}
          <Composer request={request} mode={mode} running={running} onMode={setMode} onStart={start} />
          <DoorTest />
        </section>
        <Pillar vendor="muse" side="right" agents={agents} blocked={stopped("muse")} />
      </div>
    </main>
  );
}
