import { z } from "zod";
import { crossSite } from "@/src/cross-site";
import { currentApprovals } from "@/src/scenario/build-live";

const Body = z.object({ id: z.string().min(1), approved: z.boolean() });

export async function POST(req: Request) {
  const denied = crossSite(req);
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "cuerpo inválido" }, { status: 400 });
  const resolved = currentApprovals()?.resolve(parsed.data.id, parsed.data.approved) ?? false;
  if (!resolved) return Response.json({ error: "no hay una aprobación pendiente con ese id" }, { status: 404 });
  return Response.json({ ok: true });
}
