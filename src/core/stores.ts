// Shops Neo knows, by domain. Anything else is a stranger, like an agent that is not your contact.
const STORES: Record<string, string> = {
  "mercadolibre.com.mx": "Mercado Libre", "amazon.com.mx": "Amazon", "walmart.com.mx": "Walmart", "bodegaaurrera.com.mx": "Bodega Aurrera", "sams.com.mx": "Sam's Club",
  "liverpool.com.mx": "Liverpool", "suburbia.com.mx": "Suburbia", "sears.com.mx": "Sears", "sanborns.com.mx": "Sanborns", "elpalaciodehierro.com": "El Palacio de Hierro",
  "coppel.com": "Coppel", "elektra.mx": "Elektra", "costco.com.mx": "Costco", "soriana.com": "Soriana", "chedraui.com.mx": "Chedraui", "homedepot.com.mx": "Home Depot",
  "officedepot.com.mx": "Office Depot", "cyberpuerta.mx": "Cyberpuerta", "ddtech.mx": "DDTech", "steren.com.mx": "Steren", "sephora.com.mx": "Sephora", "farmaciasanpablo.com.mx": "San Pablo",
  "decathlon.com.mx": "Decathlon", "innovasport.com": "Innovasport", "marti.mx": "Martí", "nike.com": "Nike", "adidas.mx": "adidas", "apple.com": "Apple", "samsung.com": "Samsung",
  "gandhi.com.mx": "Gandhi", "petco.com.mx": "Petco",
};
const TRACKING = /^(utm_|matt_|pd_|pf_|gclid|gbraid|wbraid|fbclid|msclkid|srsltid|ref|tag|aff|cid$|smid$|sid$|tracking)/i;

/** The same page without trackers, and whose it is. `store` is missing when Neo does not know the domain; undefined when it is not a safe web link. */
export function cleanLink(raw: string): { url: string; host: string; store?: string } | undefined {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return undefined;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return undefined;
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  const host = u.hostname.replace(/^www\./, "");
  const domain = Object.keys(STORES).find((d) => host === d || host.endsWith(`.${d}`));
  return { url: u.href, host, ...(domain ? { store: STORES[domain] } : {}) };
}
