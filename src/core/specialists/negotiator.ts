import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import { money, plainNumbers } from "../money";

// OG-Narrator (Xia et al., ACL 2024): the code sets the offer, the model only words it.
const MessageSchema = z.object({ message: z.string() });
const CONCESSION = [0.9, 0.95]; // share of the limit offered in each round

/** The offer for a round: a share of the limit rounded down to tens, always under what they ask. */
export function offerFor(asked: number, limit: number, round = 0): number {
  const share = CONCESSION[Math.min(round, CONCESSION.length - 1)];
  return Math.max(10, Math.min(Math.floor((limit * share) / 10) * 10, asked - 10));
}

/** The negotiation subagent: the offer comes from code; Claude writes the message without ever seeing the limit. */
export async function counterOffer(input: { asked: number; limit: number }, llm: Llm): Promise<{ offer: number; message: string; usedFallback: boolean }> {
  const offer = offerFor(input.asked, input.limit);
  try {
    const { message } = await llm.structured({ system: loadSkill("negociador"), user: JSON.stringify({ asked: input.asked, offer }), schema: MessageSchema });
    const prices = (plainNumbers(message).match(/\d+/g) ?? []).map(Number);
    if (prices.includes(offer) && prices.every((n) => n <= offer || n === input.asked)) return { offer, message, usedFallback: false };
  } catch {
    // fall through to the template
  }
  return { offer, message: `¿Me lo pueden dejar en ${money(offer)}? Lo aparto hoy.`, usedFallback: true };
}
