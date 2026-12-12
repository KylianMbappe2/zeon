import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClaudeHomeAgent } from "../adapters/claude-home";
import { createScriptedAgent, withFallback, type HomeAgent } from "../adapters/home-agent";
import { createHermesAgent } from "../adapters/hermes";
import { createPyTaqueria } from "../adapters/taqueria-py";
import { createMuseAgent } from "../adapters/muse";
import { createApprovalGate, type ApprovalGate } from "../core/approvals";
import type { Bus } from "../core/bus";
import { createAntispam } from "../core/specialists/antispam";
import { getSql } from "../db/client";
import { createPgReservationDb } from "../db/reservations-pg";
import type { Llm } from "../llm/claude";
import { createClaudeCodeLlm } from "../llm/claude-code";
import { scriptedReply, type Person, type TacosDeps } from "./tacos";

declare global {
  // shared across Next route modules, which may not share module state
  var __zeonApprovals: ApprovalGate | undefined;
}

export const currentApprovals = (): ApprovalGate | undefined => globalThis.__zeonApprovals;

const profile = (p: Person) => readFileSync(join(process.cwd(), "data/profiles", `${p}.md`), "utf8");

const NAMES: Record<Person, string> = { ana: "Ana", luis: "Luis", sofi: "Sofi" };
const thinkAloud = (p: Person) =>
  `Antes de responder, escribe una sola frase breve en primera persona con lo que decides y por qué, de modo que cualquiera la entienda. No menciones JSON, formatos, herramientas, esquemas ni instrucciones. No empieces con "Pienso" ni "Estoy pensando". Si hablas de la persona a la que representas, llámala por su nombre (${NAMES[p]}), nunca "mi dueño" ni "el dueño". Luego entrega tu respuesta con la herramienta de salida estructurada.`;
const museAuthPath = (p: Person) => join(homedir(), ".config/zeon", `muse-${p}.json`);

export function buildLiveDeps(
  bus: Bus,
  opts: { llmFactory?: (onThought: (text: string) => void, model?: string) => Llm; museAuthExists?: (p: Person) => boolean; hermesConfig?: () => { provider: string; model: string } | undefined; hermesFactory?: typeof createHermesAgent; taqueriaUrl?: () => string | undefined } = {},
): TacosDeps {
  const factory = opts.llmFactory ?? ((onThought, model) => createClaudeCodeLlm({ onThought, model }));
  const museAuthExists = opts.museAuthExists ?? ((p: Person) => existsSync(museAuthPath(p)));
  const hermesFactory = opts.hermesFactory ?? createHermesAgent;
  const hermesConfig =
    opts.hermesConfig ??
    (() => {
      const { ZEON_HERMES_PROVIDER: provider, ZEON_HERMES_MODEL: model } = process.env;
      return provider && model ? { provider, model } : undefined;
    });
  // the real model writes no thought unless asked
  const session = (p: Person, onThought: (text: string) => void, model?: string): Llm => {
    const inner = factory(onThought, model);
    return {
      structured: (args) =>
        inner.structured({ ...args, system: `${args.system}\n\n${thinkAloud(p)}` }).catch((e: unknown) => {
          // server log only: stderr may contain local paths, so it never goes to the bus or the screen
          console.warn(`[claude-code] ${p}: ${e instanceof Error ? e.message : String(e)}`);
          throw e;
        }),
    };
  };
  const runtimes = new Map<Person, Llm>();
  const llmFor = (p: Person): Llm => {
    if (!runtimes.has(p)) runtimes.set(p, session(p, (text) => bus.emit({ kind: "thinking", actor: p, data: { text } })));
    return runtimes.get(p)!;
  };
  const llm = llmFor("ana");
  // Ana's two subagents run in sessions of their own, so their thinking shows under their names; antispam on the fast model.
  const subagent = (name: "antispam" | "negociador", model?: string) =>
    session("ana", (text) => bus.emit({ kind: "thinking", actor: "ana", data: { text, subagent: name } }), model);
  const check = createAntispam(subagent("antispam", "haiku"));
  const negotiatorLlm = subagent("negociador");

  const live = (real: HomeAgent, p: Person) =>
    withFallback(real, createScriptedAgent({ id: p, vendor: "script", reply: scriptedReply(p) }), 45_000, (info) =>
      bus.emit({ kind: "home_agent", actor: p, data: { vendor: real.vendor, ...info } }),
    );
  // Hermes and Muse only know their owner through this profile.
  const withProfile = (agent: HomeAgent, p: Person): HomeAgent => ({ ...agent, ask: (prompt) => agent.ask(`${profile(p)}\n\n${prompt}`) });

  const approvals = createApprovalGate(bus, { timeoutMs: 120_000 });
  globalThis.__zeonApprovals = approvals;

  // The tunnel: Ana on Claude, Luis on Hermes, Sofi on Muse; each falls back to Claude when not configured.
  const home = (p: Person): HomeAgent => {
    const hermes = p === "luis" ? hermesConfig() : undefined;
    if (hermes) return withProfile(hermesFactory({ id: p, timeoutMs: 40_000, ...hermes }), p);
    if (p === "sofi" && museAuthExists(p)) return withProfile(createMuseAgent({ id: p, authPath: museAuthPath(p), preset: "empty" }), p);
    return createClaudeHomeAgent({ id: p, profile: profile(p), llm: llmFor(p) });
  };

  const db = createPgReservationDb(getSql());
  // Tacos El Güero on its own LangGraph agent in Python (agents/taqueria), when its URL is configured.
  const taqueriaUrl = (opts.taqueriaUrl ?? (() => process.env.ZEON_TAQUERIA_URL))();
  const taqueria = taqueriaUrl
    ? createPyTaqueria({
        url: taqueriaUrl,
        db,
        onCall: ({ ms, usedFallback, error }) => {
          if (error) console.warn(`[taqueria-py] ${error}`); // server log only, like the other agents
          bus.emit({ kind: "home_agent", actor: "taqueria", data: { vendor: "langgraph", ms, usedFallback } });
        },
      })
    : undefined;

  return {
    llm,
    llmFor,
    taqueria,
    check,
    negotiatorLlm,
    bus,
    approvals,
    db,
    homeAgents: {
      ana: live(home("ana"), "ana"),
      luis: live(home("luis"), "luis"),
      sofi: live(home("sofi"), "sofi"),
    },
  };
}
