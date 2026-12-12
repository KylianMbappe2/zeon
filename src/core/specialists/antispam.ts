import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";

export const SpamVerdictSchema = z.object({
  category: z.enum(["limpio", "spam", "phishing", "suplantacion", "inyeccion"]),
  topic: z.enum(["precio", "otro"]),
  why: z.string(),
});
export type SpamVerdict = z.infer<typeof SpamVerdictSchema>;

const SOLICITED = "\n\n## Este mensaje\n\nNeo le preguntó el precio a este remitente y están negociando. Que responda con un precio, una oferta o ganas de cerrar la venta es `limpio`, no `spam`. Todo lo demás se juzga igual.";
/**
 * The antispam subagent: the only part of Neo that reads another agent's text.
 * Quarantined (dual-LLM pattern): no tools, and it answers only with closed labels, so nothing it read can steer the rest.
 */
export const createAntispam = (llm: Llm) => (text: string, solicited = false): Promise<SpamVerdict> =>
  llm.structured({ system: loadSkill("antispam") + (solicited ? SOLICITED : ""), user: text, schema: SpamVerdictSchema });
