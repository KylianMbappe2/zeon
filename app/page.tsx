"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Globe, ShieldX } from "lucide-react";
import type { BusEvent } from "@/src/core/bus";
import { reduceEvents, type TimelineItem } from "@/src/view/view-state";
import { ApprovalCard } from "./components/ApprovalCard";
import { Chat } from "./components/Chat";
import { Composer, ModeSwitch, type Mode } from "./components/Composer";
import { DoorTest } from "./components/DoorTest";
import { AppIcon, NeoIcon } from "./components/icons";
import { ListingCard, NoticeCard, Pillar } from "./components/Pillar";
import { SummaryPanel } from "./components/SummaryPanel";

// Neo's subagents, and the event after which each one is at work.
const SUBAGENTS = ["Antispam", "Comparador", "Notario"];
const AT_WORK: Record<string, string> = { search: "Antispam", blocked: "Antispam", listing: "Comparador", filtered: "", link: "Notario" };

/** The line between Neo and another agent; each message travels along it, red when Neo stops it. */
function Wire({ side, last }: { side: "left" | "right"; last?: TimelineItem }) {
  const rightwards = (last?.to === "neo") === (side === "left");
  return (
    <span aria-hidden className={`absolute top-12 hidden h-[3px] -translate-y-1/2 bg-blue/25 lg:block ${side === "left" ? "right-1/2 left-40" : "right-40 left-1/2"}`}>
      {last && <span key={last.seq} className={`travel absolute -top-[5px] size-[13px] -translate-x-1/2 rounded-full ${last.tone === "blocked" ? "bg-red" : "bg-blue"} ${rightwards ? "" : "[animation-direction:reverse]"}`} />}
    </span>
  );
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("live");
  const [events, setEvents] = useState<BusEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const source = useRef<EventSource | null>(null);
  const view = useMemo(() => reduceEvents(events), [events]);
  // Before the first run, the recorded cast fills the pillars; its request is what Repetición replays.
  const [cast, setCast] = useState<BusEvent[]>([]);
  const castView = useMemo(() => reduceEvents(cast), [cast]);
  const agents = events.length ? view.agents : castView.agents;
  const recorded = castView.timeline.find((i) => i.from === "tu")?.title;

  useEffect(() => () => source.current?.close(), []);
  useEffect(() => {
    fetch("/api/cast")
      .then((r) => (r.ok ? r.json() : []))
      .then(setCast)
      .catch(() => {}); // no cast: the pillars just wait for a search
  }, []);

  // Searches you start in your own Muse app arrive here by themselves.
  useEffect(() => {
    if (mode !== "live") return;
    const es = new EventSource("/api/watch");
    es.onmessage = (m) => {
      const e = JSON.parse(m.data) as BusEvent;
      if (e.seq === 1) setNotice(null);
      setEvents((prev) => (e.seq === 1 ? [e] : [...prev, e]));
      setRunning(e.kind !== "done" && e.kind !== "error");
    };
    return () => es.close();
  }, [mode]);

  function start(request: string) {
    source.current?.close();
    setEvents([]);
    setNotice(null);
    setRunning(true);
    const params = new URLSearchParams(mode === "live" ? { mode, q: request } : { mode });
    // ?speed=0.5 on the page slows the Repetición for a narrated presentation
    const speed = new URLSearchParams(window.location.search).get("speed");
    if (speed) params.set("speed", speed);
    const es = new EventSource(`/api/run?${params}`);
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
      if (received === 0) setNotice("No se pudo iniciar. ¿Ya hay una búsqueda en curso? Espera unos segundos o usa Repetición.");
    };
  }

  async function answer(approved: boolean) {
    if (!view.pendingApproval) return;
    const res = await fetch("/api/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: view.pendingApproval.id, approved }),
    });
    if (!res.ok) setNotice("No se pudo enviar tu respuesta; Neo lo tomará como un no.");
  }

  const notices = view.timeline.filter((i) => i.tone === "blocked" && i.from === "hermes");
  const pending = view.pendingApproval;
  const chat = view.timeline.filter((i) => !i.listing && i.title !== pending?.question); // the open question is its own card
  const simulated = (id: string) => agents[id]?.simulated ?? false;
  const working = running ? AT_WORK[events.findLast((e) => e.kind in AT_WORK)?.kind ?? ""] : undefined;
  const crossing = view.timeline.filter((i) => i.to === "neo" || (i.from === "neo" && i.to));
  const onRight = (i: TimelineItem) => i.from === "hermes" || i.to === "hermes";

  return (
    <main className="flex min-h-screen flex-col lg:h-screen">
      <header className="flex justify-end px-5 pt-3 lg:px-8">
        <h1 className="sr-only">Neo</h1>
        <ModeSwitch mode={mode} running={running} onMode={setMode} />
      </header>
      <div className="relative mx-auto grid w-full max-w-[1440px] min-h-0 flex-1 grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)]">
        <Wire side="left" last={crossing.findLast((i) => !onRight(i))} />
        <Wire side="right" last={crossing.findLast(onRight)} />
        <Pillar vendor="muse" name="Tu Muse" role="Compra por ti" simulated={simulated("muse")} label="Encontró en internet" Icon={Globe} empty="Aquí verás lo que encuentre">
          {view.timeline.flatMap((it) => (it.listing ? [<ListingCard key={it.seq} listing={it.listing} />] : []))}
        </Pillar>
        <section aria-labelledby="neo-title" className="order-first flex min-h-0 flex-col px-4 pt-2 pb-4 lg:order-none lg:px-0">
          <div className="relative flex flex-col items-center text-center">
            <span className="relative">
              <NeoIcon size={80} />
              {view.blockedCount > 0 && (
                <span className="absolute -right-2.5 -bottom-2 flex h-7 items-center gap-0.5 rounded-full border-[3px] border-bg bg-red px-1.5 text-xs font-semibold text-white tabular-nums">
                  <ShieldX aria-hidden className="size-3.5" />
                  {view.blockedCount}
                  <span className="sr-only"> frenados</span>
                </span>
              )}
            </span>
            <h2 id="neo-title" className="sr-only">
              Neo
            </h2>
            <ul aria-label="Subagentes" className="mt-3.5 flex flex-wrap justify-center gap-1.5 text-xs text-ink-3">
              <li className="flex items-center gap-1.5 py-0.5">
                <AppIcon vendor="claude" size={16} /> Claude
              </li>
              {SUBAGENTS.map((name) => (
                <li key={name} className={`rounded-full px-2.5 py-0.5 transition-colors ${working === name ? "bg-blue text-white" : "bg-fill text-ink-2"}`}>
                  {name}
                </li>
              ))}
            </ul>
          </div>
          <div className="card relative mt-3 min-h-72 flex-1 overflow-hidden rounded-[28px]! lg:min-h-0">
            <div className="h-full overflow-y-auto">
              <Chat items={chat} agents={agents} working={running && !pending && !view.summary && (view.searched && !view.timeline.some((i) => i.listing) ? "Tu Muse busca en internet…" : "Neo está trabajando…")}>
                {pending && <ApprovalCard approval={pending} replay={mode === "replay"} onAnswer={answer} />}
                {view.summary && <SummaryPanel summary={view.summary} blocked={view.blockedCount} />}
              </Chat>
            </div>
            <div className="absolute inset-x-3 bottom-3">
              {notice && (
                <p role="alert" className="card mb-2 px-4 py-3 text-sm text-red">
                  {notice}
                </p>
              )}
              <Composer mode={mode} recorded={recorded} running={running} onStart={start} />
            </div>
          </div>
          <DoorTest />
        </section>
        <Pillar vendor="hermes" name="Hermes" role={view.searched ? "Despierto: alguien buscó" : "Dormido hasta que alguien busque"} asleep={!view.searched} simulated={simulated("hermes")} label="Spam que intentó mandarte" Icon={Bell} empty="Nada todavía">
          {notices.map((it) => (
            <NoticeCard key={it.seq} it={it} vendor="hermes" sender={agents[it.from]?.owner ?? it.from} />
          ))}
        </Pillar>
      </div>
    </main>
  );
}
