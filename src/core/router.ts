import type { EnvoyMessage } from "./protocol";
import type { SpamVerdict } from "./specialists/antispam";

export type SpecialistId = "negociador" | "coordinador" | "verificador" | "ninguno";

const BY_TOPIC: Record<SpamVerdict["topic"], SpecialistId> = { precio: "negociador", horario: "coordinador", verificacion: "verificador", otro: "ninguno" };

/**
 * The generalist at the firewall hands each admitted message to a specialist. It decides in code and never reads
 * another agent's text: for free text it uses the topic label the antispam subagent gave. When unsure, `ninguno`.
 */
export function route(msg: EnvoyMessage, topic?: SpamVerdict["topic"]): { specialist: SpecialistId; why: string; byModel: false } {
  const pick = (specialist: SpecialistId, why: string) => ({ specialist, why, byModel: false as const });
  if (msg.topic === "schedule") return pick("coordinador", "es un tema de horarios");
  if (msg.topic === "reservation" && ["request", "propose", "counter"].includes(msg.type)) return pick("negociador", "es una oferta de reserva");
  if (msg.topic === "reservation" && msg.type === "accept") return pick("verificador", "hay que comprobar la reserva aceptada");
  if (topic && topic !== "otro") return pick(BY_TOPIC[topic], `el antispam dice que el texto trata de ${topic}`);
  return pick("ninguno", "no hay un especialista claro; no improvisa");
}
