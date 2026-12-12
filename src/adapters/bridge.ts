import { z } from "zod";
import type { BusEvent } from "../core/bus";
import { money } from "../core/money";
import { MAX_REQUEST, REASONS } from "../view/view-state";
import { createScriptedAgent, type HomeAgent } from "./home-agent";
import type { Market } from "./market";

/** What the person's own Muse app hands to Neo: it already understood the request and searched. */
export const MuseFindsSchema = z.object({
  pedido: z.string().trim().min(1).max(MAX_REQUEST).describe("Lo que te escribió la persona, tal cual"),
  producto: z.string().trim().min(1).max(120).describe("Lo que hay que encontrar, corto, con su medida o modelo"),
  tope: z.number().positive().nullable().describe("Lo más que quiere pagar, en pesos mexicanos; null si no lo dijo"),
  tienda: z.string().max(80).nullable().describe("Dominio de la tienda que nombró, por ejemplo mercadolibre.com.mx; null si no nombró ninguna"),
  resultados: z
    .array(z.object({
      titulo: z.string().min(1).max(300),
      precio: z.number().positive().nullable().describe("En pesos; null si no lo viste. No lo inventes"),
      url: z.string().max(2000).describe("El link exacto de la página del producto"),
    }))
    .min(1)
    .max(8)
    .describe("Lo que encontraste en internet, en tu orden de preferencia"),
});
export type MuseFinds = z.infer<typeof MuseFindsSchema>;

/** The real Muse's half of the flow: its reading of the request, its search, and its order of preference. */
export function fromMuse(f: MuseFinds): { muse: HomeAgent; market: Market } {
  return {
    muse: createScriptedAgent({
      id: "muse", vendor: "muse",
      reply: (prompt) => {
        if (prompt.startsWith("PEDIDO")) return JSON.stringify({ product: f.producto, maxPrice: f.tope, site: f.tienda });
        // results keep the order Muse sent them in, so the lowest id is the one it prefers
        return JSON.stringify({ id: Math.min(...[...prompt.matchAll(/\{"id":(\d+),/g)].map((m) => Number(m[1]))) });
      },
    }),
    market: { search: async () => f.resultados.map(({ titulo, precio, url }) => ({ title: titulo.slice(0, 160), price: precio, url })) },
  };
}

/** What goes back to Muse: shops, prices, clean links and Neo's own words. Never a page title, a discarded link or the spam. */
export function reply(events: BusEvent[]): string {
  const of = (kind: BusEvent["kind"]) => events.filter((e) => e.kind === kind).map((e) => e.data as Record<string, any>); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (of("error").length) return "Neo no pudo terminar la revisión. No le pases ningún link a la persona; pídele que lo intente otra vez.";
  const links = of("link").map((l) => `- ${l.store}, ${l.price === null ? "precio por confirmar en la tienda" : money(l.price)}: ${l.url}`);
  const reasons = of("listing").flatMap((l) => (l.reason ? [REASONS[l.reason] ?? l.reason] : []));
  const [answer] = of("approval_resolved");
  return [
    links.length ? `Links limpios. Pásale solo estos a la persona:\n${links.join("\n")}`
      : answer ? `Todo pasa de su tope. Neo le preguntó en su pantalla y ${answer.byTimeout ? "no respondió" : "dijo que no"}: no le pases ningún link.`
        : "Nada pasó el filtro de Neo: no le pases ningún link. Busca otros resultados o pídele otro nombre del producto.",
    reasons.length ? `Descarté ${reasons.length}: ${reasons.join("; ")}.` : "",
    of("blocked").length ? "También frené un aviso de spam que llegó por esta búsqueda." : "",
    links.length ? "Neo no compra ni paga: eso le toca a la persona." : "",
  ].filter(Boolean).join("\n\n");
}
