import type { SpamVerdict } from "./specialists/antispam";

export type SpecialistId = "negociador" | "ninguno";

/**
 * The generalist at the firewall hands each admitted message to a specialist. It decides in code and never reads
 * another agent's text: it uses the topic label the antispam subagent gave. When unsure, `ninguno`.
 */
export function route(topic?: SpamVerdict["topic"]): { specialist: SpecialistId; why: string; byModel: false } {
  if (topic === "precio") return { specialist: "negociador", why: "el antispam dice que el texto trata de precio", byModel: false };
  return { specialist: "ninguno", why: "no hay un especialista claro; no improvisa", byModel: false };
}
