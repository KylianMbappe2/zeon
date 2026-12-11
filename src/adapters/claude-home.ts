import { z } from "zod";
import type { AgentId } from "../core/protocol";
import type { Llm } from "../llm/claude";
import type { HomeAgent } from "./home-agent";

const AnswerSchema = z.object({ answer: z.string() });

export function createClaudeHomeAgent(opts: { id: AgentId; profile: string; llm: Llm }): HomeAgent {
  const system = `Eres el agente personal de esta persona. Respondes por ella usando solo lo que dice su perfil.\n\n${opts.profile}`;
  return {
    id: opts.id,
    vendor: "claude",
    ask: async (prompt) => (await opts.llm.structured({ system, user: prompt, schema: AnswerSchema })).answer,
  };
}
