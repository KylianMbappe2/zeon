import { generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";
import type { AgentCard, AgentId, EnvoyMessage, SignedEnvelope } from "./protocol";

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function createIdentity(card: Omit<AgentCard, "publicKey">): { card: AgentCard; privateKey: KeyObject } {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return { card: { ...card, publicKey: publicKey.export({ type: "spki", format: "pem" }).toString() }, privateKey };
}

export function signMessage(message: EnvoyMessage, privateKey: KeyObject): SignedEnvelope {
  return { message, signature: sign(null, Buffer.from(canonicalJson(message)), privateKey).toString("base64") };
}

export function verifyEnvelope(env: SignedEnvelope, registry: Map<AgentId, AgentCard>): boolean {
  const card = registry.get(env.message.from);
  if (!card) return false;
  try {
    return verify(null, Buffer.from(canonicalJson(env.message)), card.publicKey, Buffer.from(env.signature, "base64"));
  } catch {
    return false;
  }
}
