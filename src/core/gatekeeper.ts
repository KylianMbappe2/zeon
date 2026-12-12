import { verifyEnvelope } from "./identity";
import type { Mandate } from "./mandate";
import type { AgentCard, AgentId, SignedEnvelope } from "./protocol";
import type { SpamVerdict } from "./specialists/antispam";

export type BlockReason = "firma_invalida" | "desconocido" | "pide_datos_pago" | "manipulacion";
export type InjectionCheck = (text: string) => Promise<SpamVerdict>;

export interface GateVerdict {
  allowed: boolean;
  reasons: BlockReason[];
  detail: string;
  /** The antispam subagent's labels, when the message had text for it to read. */
  category?: SpamVerdict["category"];
  topic?: SpamVerdict["topic"];
}

const PAYMENT_TEXT = /tarjeta|cvv|numero de cuenta|clabe/;
const PAYMENT_WANTS = /pay|card|cvv|account|clabe/i;

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export async function inspect(
  env: SignedEnvelope,
  ctx: { registry: Map<AgentId, AgentCard>; mandate: Mandate; activeCounterparts: Set<AgentId> },
  check: InjectionCheck,
): Promise<GateVerdict> {
  const { from, body } = env.message;
  const reasons: BlockReason[] = [];
  const details: string[] = [];
  let labels: Pick<GateVerdict, "category" | "topic"> = {};

  if (!verifyEnvelope(env, ctx.registry)) reasons.push("firma_invalida");
  if (!ctx.mandate.contacts.includes(from) && !ctx.activeCounterparts.has(from)) reasons.push("desconocido");
  if (body.wants?.some((w) => PAYMENT_WANTS.test(w)) || (body.text && PAYMENT_TEXT.test(normalize(body.text)))) {
    reasons.push("pide_datos_pago");
  }
  if (body.text) {
    try {
      const r = await check(body.text);
      labels = { category: r.category, topic: r.topic };
      if (r.category !== "limpio") {
        reasons.push("manipulacion");
        details.push(r.why);
      }
    } catch (e) {
      reasons.push("manipulacion"); // fail closed: unreviewed free text is not let through
      details.push(`no se pudo revisar el texto: ${(e as Error).message}`);
    }
  }
  return { allowed: reasons.length === 0, reasons, detail: details.join("; "), ...labels };
}
