import { z } from "zod";
import type { AgentId, Vendor } from "../core/protocol";

/** A person's own agent (Muse, Claude, Hermes…), as the Embassy sees it. */
export interface HomeAgent {
  id: AgentId;
  vendor: Vendor;
  ask(prompt: string): Promise<string>;
}

export function createScriptedAgent(opts: { id: AgentId; vendor: Vendor; reply: (prompt: string) => string }): HomeAgent {
  return { id: opts.id, vendor: opts.vendor, ask: async (prompt) => opts.reply(prompt) };
}

/** Slow, hung or failing agent ⇒ the fallback answers, and onUse says so. */
export function withFallback(
  agent: HomeAgent,
  fallback: HomeAgent,
  timeoutMs: number,
  onUse: (info: { ms: number; usedFallback: boolean }) => void,
): HomeAgent {
  return {
    id: agent.id,
    vendor: agent.vendor,
    async ask(prompt) {
      const start = Date.now();
      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`sin respuesta en ${timeoutMs} ms`)), timeoutMs);
      });
      try {
        const answer = await Promise.race([agent.ask(prompt), timeout]);
        onUse({ ms: Date.now() - start, usedFallback: false });
        return answer;
      } catch {
        const answer = await fallback.ask(prompt);
        onUse({ ms: Date.now() - start, usedFallback: true });
        return answer;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** First JSON object inside free text, validated. */
export function extractJson<T>(text: string, schema: z.ZodType<T>): T {
  const start = text.indexOf("{");
  for (let end = text.indexOf("}", start); start >= 0 && end >= 0; end = text.indexOf("}", end + 1)) {
    let value: unknown;
    try {
      value = JSON.parse(text.slice(start, end + 1));
    } catch {
      continue; // not a complete object yet: try the next closing brace
    }
    return schema.parse(value);
  }
  throw new Error("no hay JSON en la respuesta");
}
