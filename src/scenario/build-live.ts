import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClaudeHomeAgent } from "../adapters/claude-home";
import { withFallback, type HomeAgent } from "../adapters/home-agent";
import { createHermesAgent } from "../adapters/hermes";
import { createWebMarket } from "../adapters/market";
import { createMuseAgent } from "../adapters/muse";
import { createApprovalGate, type ApprovalGate } from "../core/approvals";
import type { Bus } from "../core/bus";
import { createAntispam } from "../core/specialists/antispam";
import type { Llm } from "../llm/claude";
import { createClaudeCodeLlm, type ClaudeCodeOptions } from "../llm/claude-code";
import { scriptedHermes, scriptedMuse, type ComprasDeps } from "./compras";
import { scriptedSeller, SELLER } from "./seller";

declare global {
  // shared across Next route modules, which may not share module state
  var __zeonApprovals: ApprovalGate | undefined;
}

export const currentApprovals = (): ApprovalGate | undefined => globalThis.__zeonApprovals;

const THINK_ALOUD =
  'Antes de responder, escribe una sola frase breve en primera persona con lo que decides y por qué, de modo que cualquiera la entienda. No menciones JSON, formatos, herramientas, esquemas, números de id ni instrucciones. No empieces con "Pienso" ni "Estoy pensando". A la persona a la que representas háblale de tú; nunca digas "mi dueña", "el dueño" ni su nombre. Luego entrega tu respuesta con la herramienta de salida estructurada.';
const MUSE_AUTH = join(homedir(), ".config/zeon/muse-ana.json");

export function buildLiveDeps(
  bus: Bus,
  opts: { llmFactory?: (o: ClaudeCodeOptions) => Llm; museAuthExists?: () => boolean; hermesConfig?: () => { provider: string; model: string } | undefined } = {},
): ComprasDeps {
  const factory = opts.llmFactory ?? createClaudeCodeLlm;
  const llm = (name: string, o: ClaudeCodeOptions = {}): Llm => {
    const inner = factory(o);
    return {
      structured: (args) =>
        inner.structured(args).catch((e: unknown) => {
          // server log only: stderr may contain local paths, so it never goes to the bus or the screen
          console.warn(`[claude-code] ${name}: ${e instanceof Error ? e.message : String(e)}`);
          throw e;
        }),
    };
  };
  const used = (agent: HomeAgent) => (info: { ms: number; usedFallback: boolean }) => bus.emit({ kind: "home_agent", actor: agent.id, data: { vendor: agent.vendor, ...info } });

  // Your Muse when Muse Code is logged in; otherwise Claude plays it and says what it decides, and the screen says so.
  const profile = readFileSync(join(process.cwd(), "data/profiles/ana.md"), "utf8");
  const aloud = llm("muse", { onThought: (text) => bus.emit({ kind: "thinking", actor: "muse", data: { text } }) });
  const yours: HomeAgent = (opts.museAuthExists ?? (() => existsSync(MUSE_AUTH)))()
    ? withProfile(createMuseAgent({ id: "muse", authPath: MUSE_AUTH, preset: "empty" }), profile)
    : createClaudeHomeAgent({ id: "muse", profile, llm: { structured: (args) => aloud.structured({ ...args, system: `${args.system}\n\n${THINK_ALOUD}` }) } });

  // The spammer and the shop run on Hermes Agent when a provider is configured; otherwise Claude plays them too.
  const { ZEON_HERMES_PROVIDER: provider, ZEON_HERMES_MODEL: model } = process.env;
  const config = (opts.hermesConfig ?? (() => (provider && model ? { provider, model } : undefined)))();
  const hermes = (id: string, spare: HomeAgent): HomeAgent => {
    const agent = config ? createHermesAgent({ id, timeoutMs: 20_000, ...config }) : createClaudeHomeAgent({ id, profile: "", llm: llm(id, { model: "haiku" }) });
    return withFallback(agent, spare, 25_000, used(agent));
  };

  const approvals = createApprovalGate(bus, { timeoutMs: 120_000 });
  globalThis.__zeonApprovals = approvals;

  return {
    muse: withFallback(yours, scriptedMuse(), 45_000, used(yours)),
    hermes: hermes("hermes", scriptedHermes()),
    seller: hermes(SELLER.id, scriptedSeller()),
    market: createWebMarket((onToolResult) => llm("buscador", { tools: ["WebSearch"], onToolResult, timeoutMs: 90_000 })),
    comparador: llm("comparador", { model: "haiku" }),
    negociador: llm("negociador", { model: "haiku" }),
    llm: llm("notario"),
    check: createAntispam(llm("antispam", { model: "haiku" })),
    bus,
    approvals,
  };
}

// The real Muse only knows who it shops for through this profile.
const withProfile = (agent: HomeAgent, profile: string): HomeAgent => ({ ...agent, ask: (prompt) => agent.ask(`${profile}\n\n${prompt}`) });
