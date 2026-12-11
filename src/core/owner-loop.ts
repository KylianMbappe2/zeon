import { Command } from "@langchain/langgraph";
import { AsyncLocalStorageProviderSingleton } from "@langchain/core/singletons";
import type { ApprovalGate } from "./approvals";

export type OwnerQuestion = Parameters<ApprovalGate["request"]>[0];
type Out = { __interrupt__?: { value: OwnerQuestion }[] };

/** Runs a graph with `interrupt()` nodes: each pause goes to `ask`, and its answer resumes the same thread. */
/** Runs `fn` outside any running graph, so a graph started from inside a node is its own run, not a subgraph of it. */
export const standalone = <T>(fn: () => Promise<T>): Promise<T> => AsyncLocalStorageProviderSingleton.runWithConfig({}, fn, true);

export async function runUntilDone<O>(
  graph: { invoke(input: unknown, config: { configurable: { thread_id: string } }): Promise<unknown> },
  input: unknown,
  threadId: string,
  ask: (q: OwnerQuestion) => Promise<boolean>,
): Promise<O> {
  const cfg = { configurable: { thread_id: threadId } };
  let next = input;
  for (;;) {
    const out = (await standalone(() => graph.invoke(next, cfg))) as Out;
    const asking = out.__interrupt__?.[0];
    if (!asking) return out as O;
    next = new Command({ resume: await ask(asking.value) });
  }
}
