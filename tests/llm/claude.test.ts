import type Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { z } from "zod";
import { createClaudeLlm } from "../../src/llm/claude";

const clientReturning = (res: object) => ({ messages: { parse: async () => res } }) as unknown as Anthropic;
const args = { system: "s", user: "u", schema: z.object({ ok: z.boolean() }) };

test("devuelve parsed_output", async () => {
  const llm = createClaudeLlm(clientReturning({ stop_reason: "end_turn", parsed_output: { ok: true } }));
  await expect(llm.structured(args)).resolves.toEqual({ ok: true });
});

test("refusal lanza error para que el llamador use su respaldo", async () => {
  const llm = createClaudeLlm(clientReturning({ stop_reason: "refusal", parsed_output: null }));
  await expect(llm.structured(args)).rejects.toThrow(/refusal/);
});

test("salida sin parsear lanza error", async () => {
  const llm = createClaudeLlm(clientReturning({ stop_reason: "max_tokens", parsed_output: null }));
  await expect(llm.structured(args)).rejects.toThrow();
});
