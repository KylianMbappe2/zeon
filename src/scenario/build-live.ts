import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { createClaudeHomeAgent } from "../adapters/claude-home";
import { createScriptedAgent, withFallback, type HomeAgent } from "../adapters/home-agent";
import { createMuseAgent } from "../adapters/muse";
import { createApprovalGate, type ApprovalGate } from "../core/approvals";
import type { Bus } from "../core/bus";
import type { InjectionCheck } from "../core/gatekeeper";
import { getSql } from "../db/client";
import { createPgReservationDb } from "../db/reservations-pg";
import { createClaudeLlm } from "../llm/claude";
import { loadSkill } from "../llm/skills";
import { scriptedReply, type Person, type TacosDeps } from "./tacos";

declare global {
  // shared across Next route modules, which may not share module state
  var __zeonApprovals: ApprovalGate | undefined;
}

export const currentApprovals = (): ApprovalGate | undefined => globalThis.__zeonApprovals;

const CheckSchema = z.object({ manipulative: z.boolean(), why: z.string() });
const profile = (p: Person) => readFileSync(join(process.cwd(), "data/profiles", `${p}.md`), "utf8");

export function buildLiveDeps(bus: Bus): TacosDeps {
  const llm = createClaudeLlm();
  const portero = loadSkill("portero");
  const check: InjectionCheck = (text) => llm.structured({ system: portero, user: text, schema: CheckSchema });

  const live = (real: HomeAgent, p: Person) =>
    withFallback(real, createScriptedAgent({ id: p, vendor: "script", reply: scriptedReply(p) }), 45_000, (info) =>
      bus.emit({ kind: "home_agent", actor: p, data: { vendor: real.vendor, ...info } }),
    );
  const muse = (p: Person): HomeAgent => {
    const agent = createMuseAgent({ id: p, authPath: join(homedir(), ".config/zeon", `muse-${p}.json`), preset: "empty" });
    return { ...agent, ask: (prompt) => agent.ask(`${profile(p)}\n\n${prompt}`) }; // Muse only knows its owner through this profile
  };

  const approvals = createApprovalGate(bus, { timeoutMs: 120_000 });
  globalThis.__zeonApprovals = approvals;

  return {
    llm,
    check,
    bus,
    approvals,
    db: createPgReservationDb(getSql()),
    homeAgents: {
      ana: live(muse("ana"), "ana"),
      luis: live(muse("luis"), "luis"),
      sofi: live(createClaudeHomeAgent({ id: "sofi", profile: profile("sofi"), llm }), "sofi"),
    },
  };
}
