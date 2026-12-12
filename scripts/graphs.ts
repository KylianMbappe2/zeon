// Prints the Mermaid diagrams of the two graphs: the purchase and Neo's firewall.
// Runs the scripted purchase with fakes (no real claude) to get the compiled graphs.
import { StateGraph } from "@langchain/langgraph";
import { createApprovalGate } from "../src/core/approvals";
import { Bus } from "../src/core/bus";
import { createOrderDb } from "../src/core/specialists/verifier";
import type { Llm } from "../src/llm/claude";
import { runCompras, scriptedHermes, scriptedMuse } from "../src/scenario/compras";

// shortcut: grabs graphs by patching compile and relies on build order (firewall first, purchase second); extract a builder if this order ever changes.
type Compiled = { getGraphAsync(): Promise<{ drawMermaid(): string }> };
const compiled: Compiled[] = [];
const compile = StateGraph.prototype.compile;
StateGraph.prototype.compile = function (this: StateGraph<never>, ...args: Parameters<typeof compile>) {
  const g = compile.apply(this, args);
  compiled.push(g as unknown as Compiled);
  return g;
} as typeof compile;

const llm: Llm = { structured: async ({ schema }) => schema.parse({ text: "Apartado." }) };
async function main() {
  const bus = new Bus();
  await runCompras({
    llm, check: async () => ({ category: "limpio", topic: "otro", why: "" }), muse: scriptedMuse(), hermes: scriptedHermes(), bus,
    approvals: createApprovalGate(bus, { timeoutMs: 1000, policy: () => true }), db: createOrderDb(),
  });
  const [firewall, purchase] = compiled;
  for (const [title, g] of [["La compra", purchase], ["Neo: recibir", firewall]] as const) {
    console.log(`%% ${title}\n${(await g.getGraphAsync()).drawMermaid()}\n`);
  }
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
