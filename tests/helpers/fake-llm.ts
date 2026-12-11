import type { Llm } from "../../src/llm/claude";

/** Test double: the responder's answer goes through the real schema, like Claude's would. */
export const fakeLlm = (responder: (system: string, user: string) => unknown): Llm => ({
  async structured({ system, user, schema }) {
    return schema.parse(await responder(system, user));
  },
});
