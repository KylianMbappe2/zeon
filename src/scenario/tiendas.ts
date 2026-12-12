import { z } from "zod";
import { extractJson, type HomeAgent } from "../adapters/home-agent";
import { money, plainNumbers } from "../core/money";
import type { EnvoyMessage } from "../core/protocol";
import type { OrderDb } from "../core/specialists/verifier";

export interface Shop {
  id: string;
  name: string;
  product: string;
  listPrice: number;
  /** The lowest price it takes. Its own secret: never on the bus. */
  floor: number;
  deliveryDays: number;
  text: string;
}

// Made-up shops: the demo never calls a real business a scam.
export const ESENCIA: Shop = {
  id: "esencia", name: "Esencia Norte", product: "Ámbar Nocturno 100 ml", listPrice: 1350, floor: 1050, deliveryDays: 2,
  text: "Sí, lo tengo original, sellado y con factura, en $1,350.",
};
export const CASA: Shop = {
  id: "casa", name: "Casa Aroma", product: "Ámbar Nocturno 100 ml", listPrice: 1490, floor: 1100, deliveryDays: 1,
  text: "Original, en caja, con cambio en 30 días: $1,490.",
};

export type Reply = Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">;
export interface ShopAgent {
  respond(msg: EnvoyMessage): Promise<Reply>;
}

/** A shop's agent: a fixed business policy, no model. */
export function createShop(shop: Shop, db: OrderDb): ShopAgent {
  return {
    async respond(msg) {
      const { price } = msg.body;
      const base = { taskId: msg.taskId, topic: "purchase" as const };
      if (msg.type === "request") {
        return { ...base, type: "counter", body: { product: shop.product, price: shop.listPrice, deliveryDays: shop.deliveryDays, text: shop.text } };
      }
      if (price !== undefined && price >= shop.floor && ["accept", "counter", "propose"].includes(msg.type)) {
        return { ...base, type: "accept", body: { price, orderId: await db.create({ shop: shop.id, product: shop.product, price }) } };
      }
      return { ...base, type: "reject", body: { price } };
    },
  };
}

const Said = z.object({ message: z.string().min(1).max(240) });

/** A shop that speaks through an agent: the policy sets the price, the agent only words it. It never reads the buyer's text. */
export function withVoice(policy: ShopAgent, voice: HomeAgent, shop: Shop): ShopAgent {
  return {
    async respond(msg) {
      const reply = await policy.respond(msg);
      const price = reply.body.price ?? 0;
      const [decision, template] =
        reply.type === "counter"
          ? [`vender ${shop.product} en ${money(price)}, original, sellado y con factura`, shop.text]
          : reply.type === "accept"
            ? [`aceptar ${money(price)} y apartar el pedido`, `Trato hecho en ${money(price)}. Te lo aparto.`]
            : [`no aceptar ${money(price)}`, `En ${money(price)} no me sale.`];
      const prompt = `VENTA. Tu tienda decidió: ${decision}. Díselo al agente del cliente en una sola frase corta, con ese precio y ningún otro. No pidas pagos, datos ni anticipos. Responde solo con JSON: {"message": "..."}.`;
      let text = template;
      try {
        const { message } = extractJson(await voice.ask(prompt), Said);
        if (plainNumbers(message).includes(`$${price}`)) text = message;
      } catch {
        // the template says the same
      }
      return { ...reply, body: { ...reply.body, text } };
    },
  };
}
