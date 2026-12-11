import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** "2026-12-18T20:00" (local time) → "Viernes 8pm" */
export function dayTime(slot: string): string {
  const [y, mo, d, h, mi] = slot.split(/[-T:]/).map(Number);
  const day = DAYS[new Date(y, mo - 1, d).getDay()];
  return `${day} ${h % 12 || 12}${mi ? `:${String(mi).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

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
    text: `${dayTime(slot)}, ${place}, $${pricePerPerson} por persona, reservado${verified ? " y verificado" : ""}. Bloqueé ${blocked} intento(s).`,
    usedFallback: true,
  };
}
