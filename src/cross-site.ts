/**
 * Any page the owner visits can send requests to 127.0.0.1, and these routes start Claude sessions on their
 * subscription. Browsers state who is asking; only the app itself may. No header (curl, tests) passes.
 */
export function crossSite(req: Request): Response | undefined {
  const site = req.headers.get("sec-fetch-site");
  if (!site || site === "same-origin" || site === "none") return undefined;
  return Response.json({ error: "Solo la propia app puede usar esta ruta." }, { status: 403 });
}
