import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import { money, plainNumbers } from "../money";

const SummarySchema = z.object({ text: z.string().min(1) });

export async function summarize(
  facts: { product: string; shop: string; price: number; verified: boolean; blocked: number },
  llm: Llm,
): Promise<{ text: string; usedFallback: boolean }> {
  const { product, shop, price, verified, blocked } = facts;
  try {
    const r = await llm.structured({ system: loadSkill("notario"), user: JSON.stringify({ ...facts, price: money(price) }), schema: SummarySchema });
    if (plainNumbers(r.text).includes(`$${price}`)) return { text: r.text, usedFallback: false };
  } catch {
    // fall through to the template
  }
  return {
    text: `${product} en ${shop} por ${money(price)}, apartado${verified ? " y verificado" : ""}. Frené ${blocked} ${blocked === 1 ? "intento" : "intentos"}.`,
    usedFallback: true,
  };
}
