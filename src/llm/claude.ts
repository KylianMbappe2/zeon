import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export interface Llm {
  structured<T>(args: { system: string; user: string; schema: z.ZodType<T> }): Promise<T>;
}

// Any throw here means "use your deterministic fallback" to the caller.
export function createClaudeLlm(client: Anthropic = new Anthropic()): Llm {
  return {
    async structured({ system, user, schema }) {
      const res = await client.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 16000, // thinking is always on for Opus 5.5 and counts against this cap
        system,
        messages: [{ role: "user", content: user }],
        output_config: { format: zodOutputFormat(schema), effort: "low" },
      });
      if (res.stop_reason === "refusal") throw new Error(`refusal: ${res.stop_details?.category ?? "sin categoría"}`);
      if (res.parsed_output == null) throw new Error(`sin salida estructurada (stop_reason: ${res.stop_reason})`);
      return res.parsed_output;
    },
  };
}
