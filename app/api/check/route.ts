import { z } from "zod";
import { checkAtDoor } from "@/src/core/door-check";
import { createAntispam } from "@/src/core/specialists/antispam";
import { crossSite } from "@/src/cross-site";
import { createClaudeCodeLlm } from "@/src/llm/claude-code";

const Body = z.object({ text: z.string().trim().min(1).max(500) });

// one check at a time: each one starts a real Claude Code session on the owner's subscription
let busy = false;

export async function POST(req: Request) {
  const denied = crossSite(req);
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Escribe un mensaje de 1 a 500 caracteres." }, { status: 400 });
  if (busy) return Response.json({ error: "La puerta está revisando otro mensaje; intenta en unos segundos." }, { status: 429 });
  busy = true;
  try {
    return Response.json(await checkAtDoor(parsed.data.text, createAntispam(createClaudeCodeLlm({ model: "haiku" }))));
  } finally {
    busy = false;
  }
}
