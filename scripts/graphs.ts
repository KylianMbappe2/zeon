// Prints the Mermaid diagrams of the three graphs: the dinner and the two inside each embassy.
// Runs the scripted dinner with fakes (no real claude) to get the compiled graphs.
import { StateGraph } from "@langchain/langgraph";
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { createReservationDb } from "../src/core/specialists/verifier";
import { runTacos, scriptedHomeAgents } from "../src/scenario/tacos";
import type { Llm } from "../src/llm/claude";

// shortcut: grabs graphs by patching compile and relies on build order (first embassy's two, dinner last); extract a dinner builder if this order ever changes.
type Compiled = { getGraphAsync(): Promise<{ drawMermaid(): string }> };
const compiled: Compiled[] = [];
const compile = StateGraph.prototype.compile;
StateGraph.prototype.compile = function (this: StateGraph<never>, ...args: Parameters<typeof compile>) {
  const g = compile.apply(this, args);
  compiled.push(g as unknown as Compiled);
  return g;
} as typeof compile;

// Answers every model call with the shape each specialist expects.
const llm: Llm = {
  async structured({ system, user, schema }) {
    const answer = system.includes("# Negociador") ? { offer: 280, message: "¿$280?" }
      : system.includes("# Coordinador") ? { slot: JSON.parse(user).slots[0], place: "tacos", why: "a todos les gustan" }
      : system.includes("# Notario") ? { text: "Reservado." }
      : { specialist: "ninguno", why: "texto libre" };
    return schema.parse(answer);
  },
};
async function main() {
  const bus = new Bus();
  await runTacos({
    llm, check: async () => ({ category: "limpio", topic: "otro", why: "" }), homeAgents: scriptedHomeAgents(), bus,
    approvals: createApprovalGate(bus, { timeoutMs: 1000, policy: () => true }), db: createReservationDb(),
  });

  // Embassies compile first (receive, decide each), the dinner graph last; ana's two are enough.
  const [receive, decide] = compiled;
  const dinner = compiled.at(-1)!;
  for (const [title, g] of [["Cena", dinner], ["Embajada: recibir", receive], ["Embajada: decidir", decide]] as const) {
    console.log(`%% ${title}\n${(await g.getGraphAsync()).drawMermaid()}\n`);
  }
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
