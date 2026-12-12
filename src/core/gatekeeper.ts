import { verifyEnvelope } from "./identity";
import type { Mandate } from "./mandate";
import type { AgentCard, AgentId, SignedEnvelope } from "./protocol";
import type { SpamVerdict } from "./specialists/antispam";

export type BlockReason = "firma_invalida" | "desconocido" | "pide_datos_pago" | "manipulacion" | "sin_revisar";
/** `solicited`: Neo itself asked this sender for a price, so an offer is an answer, not an unsolicited ad. */
export type InjectionCheck = (text: string, solicited?: boolean) => Promise<SpamVerdict>;

export interface GateVerdict {
  allowed: boolean;
  reasons: BlockReason[];
  detail: string;
  /** The antispam subagent's labels, when the message had text for it to read. */
  category?: SpamVerdict["category"];
  topic?: SpamVerdict["topic"];
}

const PAYMENT_TEXT = /tarjeta|cvv|numero de cuenta|clabe|(credit|debit) card|card number|bank account|account number/;
const PAYMENT_WANTS = /pay|card|cvv|account|clabe/i;

// NFKD + Cf: fullwidth letters and invisible characters must not hide a word from the rule above
const normalize = (s: string) => s.normalize("NFKD").replace(/[\p{Diacritic}\p{Cf}]/gu, "").toLowerCase();

export async function inspect(
  env: SignedEnvelope,
  ctx: { registry: Map<AgentId, AgentCard>; mandate: Mandate; solicited?: boolean },
  check: InjectionCheck,
): Promise<GateVerdict> {
  const { from, body } = env.message;
  const reasons: BlockReason[] = [];
  const details: string[] = [];
  const text = [body.product, body.text].filter(Boolean).join(". "); // both are free text another agent wrote
  let labels: Pick<GateVerdict, "category" | "topic"> = {};

  if (!verifyEnvelope(env, ctx.registry)) reasons.push("firma_invalida");
  if (!ctx.mandate.contacts.includes(from)) reasons.push("desconocido");
  if (body.wants?.some((w) => PAYMENT_WANTS.test(w)) || PAYMENT_TEXT.test(normalize(text))) {
    reasons.push("pide_datos_pago");
  }
  if (text) {
    try {
      const r = await check(text, ctx.solicited);
      labels = { category: r.category, topic: r.topic };
      if (r.category !== "limpio") {
        reasons.push("manipulacion");
        details.push(r.why);
      }
    } catch (e) {
      reasons.push("sin_revisar"); // fail closed: unreviewed free text is not let through
      console.error("el antispam no pudo revisar un texto", e); // the cause can hold local paths: log only, never in the verdict
    }
  }
  return { allowed: reasons.length === 0, reasons, detail: details.join("; "), ...labels };
}
