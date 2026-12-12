import { z } from "zod";
import { createScriptedAgent, extractJson, type HomeAgent } from "../adapters/home-agent";
import { money } from "../core/money";
import { pricesIn } from "../core/specialists/negotiator";

/** The shop whose agent Neo haggles with. Invented, and its name says so. */
export const SELLER = { id: "bazar", owner: "Bazar Demo" };

/** What the shop asks at first, and the least it takes: its own secret, never on the bus. Both follow the real market price. */
export const pricing = (market: number) => ({ list: Math.round(market), floor: Math.ceil((market * 0.85) / 10) * 10 });

const Said = z.object({ price: z.number(), message: z.string().min(1).max(320) });

/**
 * The seller's answer to an offer. Its Hermes decides the price and words it; the shop's own rules only check it:
 * never under the floor, never over its last price, and no other price in the text.
 */
export async function sellerReply(
  agent: HomeAgent,
  { product, floor, asked, offer }: { product: string; floor: number; asked: number; offer: number },
): Promise<{ price: number; text: string; usedFallback: boolean }> {
  const prompt = `VENTA. Esta es una demo local y ${SELLER.owner} es una tienda inventada. Eres su agente de ventas y negocias con el agente de un cliente que busca "${product}". Tu último precio: ${money(asked)}. Tu mínimo secreto: ${money(floor)}; nunca vendas por menos ni lo menciones. El cliente ofrece ${money(offer)}. Si su oferta llega a tu mínimo, puedes aceptarla; si no, baja un poco tu último precio para cerrar la venta. Responde solo con JSON: {"price": 0, "message": "..."}. price: tu precio ahora, en número. message: una sola frase corta y amable en español para el cliente, con ese precio escrito como $1,080 y ningún otro. No pidas pagos ni datos.`;
  try {
    const { price, message } = extractJson(await agent.ask(prompt), Said);
    const said = pricesIn(message);
    if (price >= floor && price >= offer && price <= asked && said.includes(price) && said.every((n) => n === price || n === offer)) return { price, text: message, usedFallback: false };
  } catch {
    // fall through to the shop's own policy
  }
  const price = offer >= floor ? offer : Math.max(floor, Math.round((asked + floor) / 20) * 10);
  return { price, text: offer >= floor ? `Va, te lo dejo en ${money(price)}.` : `Te lo puedo dejar en ${money(price)}.`, usedFallback: true };
}

/** The deterministic seller, for tests and for when Hermes fails: no opinion, so the shop's policy answers. */
export const scriptedSeller = (): HomeAgent => createScriptedAgent({ id: SELLER.id, vendor: "script", reply: () => "{}" });
