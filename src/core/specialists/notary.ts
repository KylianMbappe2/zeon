import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import { dayTime } from "../time";

export { dayTime };

const SummarySchema = z.object({ text: z.string().min(1) });

export async function summarize(
  facts: { slot: string; place: string; pricePerPerson: number; verified: boolean; blocked: number },
  llm: Llm,
): Promise<{ text: string; usedFallback: boolean }> {
  try {
    const r = await llm.structured({ system: loadSkill("notario"), user: JSON.stringify({ ...facts, when: dayTime(facts.slot) }), schema: SummarySchema });
    if (r.text.includes(`$${facts.pricePerPerson}`)) return { text: r.text, usedFallback: false };
  } catch {
    // fall through to the template
  }
  const { slot, place, pricePerPerson, verified, blocked } = facts;
  return {
    text: `${dayTime(slot)}, ${place}, $${pricePerPerson} por persona, reservado${verified ? " y verificado" : ""}. Bloqueé ${blocked} ${blocked === 1 ? "intento" : "intentos"}.`,
    usedFallback: true,
  };
}
