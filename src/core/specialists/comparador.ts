import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import type { Found } from "../../adapters/market";
import { cleanLink } from "../stores";

export type DiscardReason = "enlace_inseguro" | "tienda_desconocida" | "otra_cosa" | "manipulacion" | "precio_raro" | "sin_revisar";
export interface Listing extends Found {
  id: number;
  store: string;
  /** Missing when it passed. */
  reason?: DiscardReason;
}

const Labels = z.object({ items: z.array(z.object({ i: z.number(), label: z.enum(["sirve", "otra_cosa", "manipulacion"]) })) });

/**
 * Neo's comparison subagent: whose link it is, whether it is what you asked for, and whether the price makes sense.
 * Like the antispam, the model only reads titles and answers with closed labels; a result it did not label does not pass.
 */
export async function compare(product: string, found: Found[], llm: Llm): Promise<Listing[]> {
  const listings = found.map((f, id): Listing => {
    const link = cleanLink(f.url);
    if (!link) return { ...f, id, store: "enlace", reason: "enlace_inseguro" };
    return { ...f, id, url: link.url, store: link.store ?? link.host, ...(link.store ? {} : { reason: "tienda_desconocida" as const }) };
  });
  const open = listings.filter((l) => !l.reason);
  if (open.length === 0) return listings;
  const { items } = await llm.structured({ system: loadSkill("comparador"), user: JSON.stringify({ product, items: open.map(({ id, title, url }) => ({ i: id, title, page: decodeURI(new URL(url).pathname).slice(0, 160) })) }), schema: Labels }).catch(() => ({ items: [] }));
  for (const l of open) {
    const label = items.find((x) => x.i === l.id)?.label;
    if (label !== "sirve") l.reason = label ?? "sin_revisar";
  }
  // far below what the others ask, shops Neo does not know included: worth a second look, not a recommendation
  const prices = listings.filter((l) => (!l.reason || l.reason === "tienda_desconocida") && l.price !== null).map((l) => l.price!).sort((a, b) => a - b);
  if (prices.length >= 3) for (const l of open) if (!l.reason && l.price !== null && l.price < prices[Math.floor((prices.length - 1) / 2)] / 2) l.reason = "precio_raro";
  return listings;
}
