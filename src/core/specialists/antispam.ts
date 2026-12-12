import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";

export const SpamVerdictSchema = z.object({
  category: z.enum(["limpio", "spam", "phishing", "suplantacion", "inyeccion"]),
  topic: z.enum(["precio", "horario", "verificacion", "otro"]),
  why: z.string(),
});
export type SpamVerdict = z.infer<typeof SpamVerdictSchema>;

/**
 * The antispam subagent: the only part of the embassy that reads another agent's text.
 * Quarantined (dual-LLM pattern): no tools, and it answers only with closed labels, so nothing it read can steer the rest.
 */
export const createAntispam = (llm: Llm) => (text: string): Promise<SpamVerdict> =>
  llm.structured({ system: loadSkill("antispam"), user: text, schema: SpamVerdictSchema });
