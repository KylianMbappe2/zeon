// The bridge for the Muse app: one secret address that reaches only Neo's connector, never the rest of the app.
// Run it next to `pnpm dev`, then point a public https tunnel at the port it prints.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";

const PORT = 3100;
const secret = `/${randomBytes(24).toString("base64url")}/mcp`; // new on every start: closing this program closes the door
const MAX_BODY = 64 * 1024;

createServer(async (req, res) => {
  if (req.url !== secret) return res.writeHead(404).end();
  req.setEncoding("utf8"); // an accent may arrive split between two chunks
  let body = "";
  for await (const chunk of req) if ((body += chunk).length > MAX_BODY) return res.writeHead(413).end();
  const pass = ["content-type", "accept", "mcp-protocol-version", "mcp-session-id", "mcp-method", "mcp-name"];
  const headers = Object.fromEntries(pass.flatMap((h) => (typeof req.headers[h] === "string" ? [[h, req.headers[h]]] : [])));
  try {
    const r = await fetch("http://127.0.0.1:3000/api/mcp", { method: req.method, headers, ...(body ? { body } : {}) });
    res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/json" });
    if (r.body) Readable.fromWeb(r.body as ReadableStream).pipe(res);
    else res.end();
  } catch {
    if (!res.headersSent) res.writeHead(502);
    res.end();
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Puente listo en http://127.0.0.1:${PORT}\nRuta secreta del conector: ${secret}`));
