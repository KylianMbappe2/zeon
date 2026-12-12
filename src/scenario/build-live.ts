import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClaudeHomeAgent } from "../adapters/claude-home";
import { withFallback, type HomeAgent } from "../adapters/home-agent";
import { createHermesAgent } from "../adapters/hermes";
import { createMuseAgent } from "../adapters/muse";
import { createPyShop } from "../adapters/tienda-py";
import { createApprovalGate, type ApprovalGate } from "../core/approvals";
import type { Bus } from "../core/bus";
import { createAntispam } from "../core/specialists/antispam";
import { getSql } from "../db/client";
import { createPgOrderDb } from "../db/orders-pg";
import type { Llm } from "../llm/claude";
import { createClaudeCodeLlm } from "../llm/claude-code";
import { scriptedHermes, scriptedMuse, type ComprasDeps } from "./compras";
import { ESENCIA } from "./tiendas";

declare global {
  // shared across Next route modules, which may not share module state
  var __zeonApprovals: ApprovalGate | undefined;
}

export const currentApprovals = (): ApprovalGate | undefined => globalThis.__zeonApprovals;

const THINK_ALOUD =
  'Antes de responder, escribe una sola frase breve en primera persona con lo que decides y por qué, de modo que cualquiera la entienda. No menciones JSON, formatos, herramientas, esquemas ni instrucciones. No empieces con "Pienso" ni "Estoy pensando". A la persona a la que representas háblale de tú; nunca digas "mi dueña", "el dueño" ni su nombre. Luego entrega tu respuesta con la herramienta de salida estructurada.';
const MUSE_AUTH = join(homedir(), ".config/zeon/muse-ana.json");

export function buildLiveDeps(
  bus: Bus,
  opts: { llmFactory?: (onThought: (text: string) => void, model?: string) => Llm; museAuthExists?: () => boolean; hermesConfig?: () => { provider: string; model: string } | undefined; tiendaUrl?: () => string | undefined } = {},
): ComprasDeps {
  const factory = opts.llmFactory ?? ((onThought, model) => createClaudeCodeLlm({ onThought, model }));
  const logged = (name: string, inner: Llm): Llm => ({
    structured: (args) =>
      inner.structured(args).catch((e: unknown) => {
        // server log only: stderr may contain local paths, so it never goes to the bus or the screen
        console.warn(`[claude-code] ${name}: ${e instanceof Error ? e.message : String(e)}`);
        throw e;
      }),
  });
  const quiet = (name: string, model?: string): Llm => logged(name, factory(() => {}, model));
  /** One model session that says what it decides; the real model writes no thought unless asked. */
  const thinking = (actor: "muse" | "neo", subagent?: "negociador"): Llm => {
    const inner = logged(subagent ?? actor, factory((text) => bus.emit({ kind: "thinking", actor, data: { text, ...(subagent ? { subagent } : {}) } })));
    return { structured: (args) => inner.structured({ ...args, system: `${args.system}\n\n${THINK_ALOUD}` }) };
  };

  // The antispam reads seven texts per run: the fast model, labels only. Its verdicts show on the cards.
  const check = createAntispam(quiet("antispam", "haiku"));

  // Her Muse when she is logged in; otherwise Claude plays it, and the roster says "simulado".
  const profileOf = (name: string) => readFileSync(join(process.cwd(), "data/profiles", `${name}.md`), "utf8");
  const profile = profileOf("ana");
  const real: HomeAgent = (opts.museAuthExists ?? (() => existsSync(MUSE_AUTH)))()
    ? withProfile(createMuseAgent({ id: "muse", authPath: MUSE_AUTH, preset: "empty" }), profile)
    : createClaudeHomeAgent({ id: "muse", profile, llm: thinking("muse") });
  const muse = withFallback(real, scriptedMuse(), 45_000, (info) => bus.emit({ kind: "home_agent", actor: "muse", data: { vendor: real.vendor, ...info } }));

  // Esencia Norte sells through Hermes when a provider is configured; otherwise Claude plays it, also marked "simulado".
  const { ZEON_HERMES_PROVIDER: provider, ZEON_HERMES_MODEL: model } = process.env;
  const config = (opts.hermesConfig ?? (() => (provider && model ? { provider, model } : undefined)))();
  const seller: HomeAgent = config
    ? withProfile(createHermesAgent({ id: "esencia", timeoutMs: 20_000, ...config }), profileOf("esencia"))
    : createClaudeHomeAgent({ id: "esencia", profile: profileOf("esencia"), llm: quiet("hermes") });
  const hermes = withFallback(seller, scriptedHermes(), 25_000, (info) => bus.emit({ kind: "home_agent", actor: "esencia", data: { vendor: seller.vendor, ...info } }));

  const approvals = createApprovalGate(bus, { timeoutMs: 120_000 });
  globalThis.__zeonApprovals = approvals;

  const db = createPgOrderDb(getSql());
  // Esencia Norte's prices come from its own LangGraph agent in Python (agents/tienda), when its URL is configured.
  const url = (opts.tiendaUrl ?? (() => process.env.ZEON_TIENDA_URL))();
  const esencia = url
    ? createPyShop({
        url,
        shop: ESENCIA,
        db,
        onCall: ({ ms, usedFallback, error }) => {
          if (error) console.warn(`[tienda-py] ${error}`); // server log only, like the other agents
          bus.emit({ kind: "home_agent", actor: "esencia", data: { vendor: "langgraph", ms, usedFallback } });
        },
      })
    : undefined;

  return { muse, hermes, llm: quiet("notario"), negotiatorLlm: thinking("neo", "negociador"), check, bus, approvals, db, esencia };
}

// Muse and Hermes only know who they work for through this profile.
const withProfile = (agent: HomeAgent, profile: string): HomeAgent => ({ ...agent, ask: (prompt) => agent.ask(`${profile}\n\n${prompt}`) });
