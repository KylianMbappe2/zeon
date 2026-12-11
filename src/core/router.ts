import { z } from "zod";
import type { Llm } from "../llm/claude";
import { loadSkill } from "../llm/skills";
import type { EnvoyMessage } from "./protocol";

export type SpecialistId = "negociador" | "coordinador" | "verificador" | "ninguno";

const RouteSchema = z.object({
  specialist: z.enum(["negociador", "coordinador", "verificador", "ninguno"]),
  why: z.string(),
});

export async function route(msg: EnvoyMessage, llm: Llm): Promise<{ specialist: SpecialistId; why: string; byModel: boolean }> {
  if (msg.topic === "schedule") return { specialist: "coordinador", why: "es un tema de horarios", byModel: false };
  if (msg.topic === "reservation" && ["request", "propose", "counter"].includes(msg.type)) {
    return { specialist: "negociador", why: "es una oferta de reserva", byModel: false };
  }
  if (msg.topic === "reservation" && msg.type === "accept") {
    return { specialist: "verificador", why: "hay que comprobar la reserva aceptada", byModel: false };
  }
  try {
    const r = await llm.structured({
      system: loadSkill("generalista"),
      user: JSON.stringify({ type: msg.type, topic: msg.topic, body: msg.body }),
      schema: RouteSchema,
    });
    return { ...r, byModel: true };
  } catch {
    return { specialist: "ninguno", why: "no pude clasificar el mensaje; no improviso", byModel: false };
  }
}
