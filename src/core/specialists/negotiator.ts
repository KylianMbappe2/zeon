import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import { money, plainNumbers } from "../money";

const MessageSchema = z.object({ message: z.string().min(1).max(320) });
const CONCESSION = [0.8, 0.9]; // share of the limit offered in each round
export const ROUNDS = CONCESSION.length;

/** Every price a text names: numbers after a "$". Model names and sizes do not count. */
export const pricesIn = (text: string) => [...plainNumbers(text).matchAll(/\$\s?(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));

/** The offer for a round: a share of the limit rounded down to tens, always under what they ask. */
export function offerFor(asked: number, limit: number, round = 0): number {
  const share = CONCESSION[Math.min(round, CONCESSION.length - 1)];
  return Math.max(10, Math.min(Math.floor((limit * share) / 10) * 10, Math.floor(asked) - 10));
}

/**
 * Neo's negotiation subagent. OG-Narrator (Xia et al., ACL 2024): the code sets the offer, the model only words it.
 * It never sees the owner's limit, so it cannot give it away.
 */
export async function makeOffer(
  input: { product: string; asked: number; limit: number; round: number; market?: { price: number; store: string } },
  llm: Llm,
): Promise<{ offer: number; message: string; usedFallback: boolean }> {
  const { product, asked, limit, round, market } = input;
  const offer = offerFor(asked, limit, round);
  const facts = { product, offer: money(offer), ...(market ? { market: { price: money(market.price), store: market.store } } : { asked: money(asked) }) };
  try {
    const { message } = await llm.structured({ system: loadSkill("negociador"), user: JSON.stringify(facts), schema: MessageSchema });
    const said = pricesIn(message);
    if (said.includes(offer) && said.every((n) => n === offer || n === asked || n === market?.price)) return { offer, message, usedFallback: false };
  } catch {
    // fall through to the template
  }
  return { offer, message: market ? `Busco ${product}. Lo más barato que vi está en ${money(market.price)}, en ${market.store}. ¿Me lo dejas en ${money(offer)}?` : `¿Y en ${money(offer)}?`, usedFallback: true };
}
