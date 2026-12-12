import { z } from "zod";
import type { Llm } from "../llm/claude";
import { loadSkill } from "../llm/skills";

/** One search result, before Neo looks at it. */
export interface Found {
  title: string;
  price: number | null;
  url: string;
}
export interface Wanted {
  product: string;
  maxPrice: number | null;
  site: string | null;
}
export interface Market {
  search(wanted: Wanted): Promise<Found[]>;
}

const Items = z.object({ items: z.array(z.object({ title: z.string(), price: z.number().nullable(), url: z.string() })) });

/** The real internet, through a model whose only tool is web search. What it reports must appear in what the search returned. */
export function createWebMarket(llmWith: (onToolResult: (text: string) => void) => Llm): Market {
  return {
    async search(wanted) {
      let seen = "";
      const { items } = await llmWith((text) => (seen += `\n${text}`)).structured({ system: loadSkill("buscador"), user: JSON.stringify(wanted), schema: Items });
      const bare = seen.replace(/(\d),(?=\d{3})/g, "$1");
      return items
        .filter((i, n) => seen.includes(i.url) && items.findIndex((x) => x.url === i.url) === n) // no invented or repeated links
        .slice(0, 8)
        .map((i) => ({ ...i, title: i.title.slice(0, 160), price: i.price && new RegExp(`(?<![\\d.])${Math.floor(i.price)}(?!\\d)`).test(bare) ? i.price : null }));
    },
  };
}
