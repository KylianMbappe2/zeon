import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import { money, plainNumbers } from "../money";

const SummarySchema = z.object({ text: z.string().min(1) });

export async function summarize(
  facts: { product: string; store: string; price: number | null; also?: { store: string; price: number }; deal?: { store: string; price: number }; discarded: number; blocked: number },
  llm: Llm,
): Promise<{ text: string; usedFallback: boolean }> {
  const { product, store, price, also, deal, discarded, blocked } = facts;
  const figure = deal?.price ?? price ?? also?.price; // the one amount the line must get right
  try {
    const r = await llm.structured({ system: loadSkill("notario"), user: JSON.stringify({ ...facts, price: price === null ? null : money(price), also: also && { ...also, price: money(also.price) }, deal: deal && { ...deal, price: money(deal.price) } }), schema: SummarySchema });
    if (figure === undefined || plainNumbers(r.text).includes(plainNumbers(money(figure)))) return { text: r.text, usedFallback: false };
  } catch {
    // fall through to the template
  }
  return {
    text: `${deal ? `Acordé ${money(deal.price)} con ${deal.store}. ` : ""}${product} en ${store}${price === null ? ", con el precio por confirmar" : ` por ${money(price)}`}${also ? `, y en ${also.store} por ${money(also.price)}` : ""}. Descarté ${discarded} ${discarded === 1 ? "resultado" : "resultados"} y frené ${blocked} ${blocked === 1 ? "aviso" : "avisos"}.`,
    usedFallback: true,
  };
}
