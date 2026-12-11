import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";

const OfferSchema = z.object({ offer: z.number(), message: z.string() });

export async function counterOffer(
  input: { asked: number; limit: number; history: number[] },
  llm: Llm,
): Promise<{ offer: number; message: string; usedFallback: boolean }> {
  try {
    const r = await llm.structured({ system: loadSkill("negociador"), user: JSON.stringify(input), schema: OfferSchema });
    const valid = r.offer > 0 && r.offer <= input.limit && r.offer < input.asked && !r.message.includes(String(input.limit));
    if (valid) return { ...r, usedFallback: false };
  } catch {
    // fall through to the deterministic offer
  }
  const offer = fallbackOffer(input.limit);
  return { offer, message: `¿Nos lo pueden dejar en $${offer} por persona? Somos un grupo y reservamos hoy.`, usedFallback: true };
}

export const fallbackOffer = (limit: number) => Math.round((limit * 0.93) / 10) * 10;
