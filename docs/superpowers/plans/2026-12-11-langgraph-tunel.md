# LangGraph como base + túnel Hermes ↔ Muse — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The dinner flow runs as a LangGraph.js graph whose owner question is a real `interrupt()`, and Luis's home agent can be Hermes and Sofi's Muse, so three different agents talk through the embassy.

**Architecture:** `runTacos(deps)` keeps its signature and result; inside it builds a `StateGraph` (closures hold the embassies, the graph state holds plain data only) compiled with `MemorySaver`, and a driver loop turns each interrupt into `deps.approvals.request(...)` and resumes with `new Command({ resume })`. Hermes joins as one more `HomeAgent` adapter that spawns the `hermes` CLI with no tools, like the Claude Code bridge.

**Tech Stack:** Next.js 16, TypeScript strict, `@langchain/langgraph` 1.7.9 + `@langchain/core` 1.5.4 (already installed on this branch), Vitest, Hermes Agent v1.0.2 CLI at `~/.local/bin/hermes`.

**Spec:** no separate spec file. Decisions taken with Jonathan on 2026-12-11: LangGraph in TypeScript (LangGraph.js), not Python; Claude installs Hermes; Jonathan logs Hermes and Muse in himself. Everything else is the controller's call and is listed under Global Constraints.

## Global Constraints

- Branch `feat/langgraph-tunel`. Never push, never merge, never touch `main`.
- `pnpm test`, `pnpm tsc --noEmit` and `pnpm lint` (0 errors) must pass at the end of every task.
- Do not run the real `claude`, `muse` or `hermes` binaries (they spend Jonathan's subscription and Hermes has no provider yet). Tests use fakes.
- Do not start servers; port 3000 belongs to the controller's dev server.
- Agents never get terminal, file, browser or computer-use tools: they read untrusted third-party text.
- No keys or tokens in the repo or in logs.
- Copy shown to people is Spanish; code and identifiers stay English.
- Replay mode (`recordings/demo.json`) and the UI must keep working unchanged.

## Review Focus

- The owner question arrives twice when the graph resumes (LangGraph re-runs the interrupted node from its start): a person must see each question and each "decision" event exactly once.
- Ana says "No" to the asked price: the counter-offer path must still run, offer under her limit and end with a verified reservation.
- Hermes answers with a tool call, an error, a non-zero exit, garbage or nothing: the adapter must reject (fail closed) so `withFallback` answers instead, and never hang.
- Hermes not configured (no env vars) or not installed: the live run must look exactly like today (Claude badges), no crash.
- A run that throws mid-graph (taquería refuses every offer) must still reject `runTacos` with the same error text as today.

---

### Task 1: The dinner flow as a LangGraph graph

**Files:**
- Modify: `src/core/embassy.ts` (split `decideAndMaybeAsk` into reusable parts; keep the method, same behavior)
- Modify: `src/scenario/tacos.ts` (`runTacos` built on a `StateGraph`)
- Test: `tests/scenario/tacos.test.ts` (existing, must pass unchanged), new `tests/scenario/tacos-graph.test.ts`

**Interfaces:**
- Consumes: `ApprovalGate.request(q: { id; actor; question; amountPerPerson? }): Promise<boolean>` from `src/core/approvals.ts`.
- Produces: `runTacos(deps: TacosDeps)` — same signature and same resolved value `{ reservationId, pricePerPerson, blocked, summary }`. `Embassy.assess(action: ProposedAction)` returns the decision object `decide()` returns and emits the `decision` event; `Embassy.record(action: ProposedAction, approved: boolean)` pushes to history; `decideAndMaybeAsk` is rebuilt from them with identical events and ids. Also export `buildTacosGraph` only if the test needs it.

- [ ] **Step 1: Write the failing tests** in `tests/scenario/tacos-graph.test.ts`, using the scripted helpers the existing `tacos.test.ts` uses:
  - `test("the owner question is a LangGraph interrupt and is asked once")`: run `runTacos` with an approval gate whose policy answers `false` for the asked price; assert exactly one `approval_requested` event for the $350 question and exactly one `decision` event per decided action (no duplicates after resume); assert the run ends with `done` and `pricePerPerson < 350`.
  - `test("saying yes books the asked price")`: policy answers `true`; assert `pricePerPerson === 350` and one `approval_requested`.
  - `test("runTacos is driven by a compiled LangGraph graph")`: spy on or import from `@langchain/langgraph` so the test fails if `runTacos` does not go through `StateGraph.compile()` (e.g. `vi.spyOn(StateGraph.prototype, "compile")` called once).
- [ ] **Step 2: Run** `pnpm vitest run tests/scenario/tacos-graph.test.ts` — Expected: the LangGraph test FAILS (compile never called); the others may already pass (they pin behavior).
- [ ] **Step 3: Implement.** Graph nodes follow today's numbered steps (intent → slots → plan → table → doorway spam → price decision → owner → book or counter → verify → notary). Rules the graph must keep:
  - Graph state holds plain data only (invitees, availability, plan, asked, offer, message, deal, blocked, the pending question). Embassies, identities, db, bus stay in closures.
  - The owner node calls `interrupt({ id, actor, question, amountPerPerson })` as its FIRST statement and does its side effects (`record`, routing) only after it returns, because LangGraph re-runs the node on resume (verified: a node with an interrupt runs twice).
  - The approval id keeps today's format `${actor}-${action.kind}-${history.length + 1}`.
  - Driver: `cfg = { configurable: { thread_id: taskId } }`; loop `out = await graph.invoke(input, cfg)`; if `out.__interrupt__?.[0]` exists, `approved = await deps.approvals.request(that.value)` and `input = new Command({ resume: approved })`; else read the result from `out`.
  - Errors thrown inside nodes (blocked delivery, "la taquería no aceptó ninguna oferta", "Ana no aceptó $X") must still reject `runTacos` with the same message.
  - Invitees' `accept_slot` decisions may keep using `decideAndMaybeAsk` (another person's embassy).
- [ ] **Step 4: Run** `pnpm test`, `pnpm tsc --noEmit`, `pnpm lint` — Expected: all pass, including the unchanged `tests/scenario/tacos.test.ts` and `tests/recording.test.ts`.
- [ ] **Step 5: Commit** `git add src/core/embassy.ts src/scenario/tacos.ts tests/scenario/tacos-graph.test.ts package.json pnpm-lock.yaml docs/superpowers/plans/2026-12-11-langgraph-tunel.md && git commit -m "feat: dinner flow runs on a LangGraph graph"`

### Task 2: Hermes adapter and the tunnel (Claude ↔ Hermes ↔ Muse)

**Files:**
- Create: `src/adapters/hermes.ts`
- Modify: `src/core/protocol.ts` (Vendor gains `"hermes"` if missing), `src/scenario/build-live.ts`, `app/components/AgentCard.tsx` (badge label "Hermes"), `README.md` (credentials section)
- Test: new `tests/adapters/hermes.test.ts`, `tests/scenario/build-live.test.ts`

**Interfaces:**
- Consumes: `HomeAgent` (`src/adapters/home-agent.ts`), `withFallback`, the existing Muse adapter `createMuseAgent`, `createClaudeHomeAgent`, `buildLiveDeps(bus, opts)`.
- Produces: `createHermesAgent(opts: { id: AgentId; provider: string; model: string; bin?: string; timeoutMs?: number }): HomeAgent` with `vendor: "hermes"`. `buildLiveDeps` opts gain `hermesConfig?: () => { provider: string; model: string } | undefined` (default reads `ZEON_HERMES_PROVIDER` and `ZEON_HERMES_MODEL`) for tests.

- [ ] **Step 1: Write the failing tests** with a fake `hermes` executable (a small node script written to a temp dir, like the Claude Code runtime tests) that prints JSONL:
  - `test("returns the result text")`: fake prints `{"type":"system","subtype":"init",...}` then `{"type":"result","exit_code":0,"text":"{\"slots\":[]}"}`; expect `ask()` to resolve to that text, and the fake to have received the prompt on stdin and the args `chat --query-file - --format stream-json --safe-mode --ignore-rules --max-turns 1 --provider P --model M -t <toolsets>`.
  - `test("fails closed on any tool call")`: fake prints a `{"type":"tool_use",...}` line; expect reject and the child killed.
  - `test("rejects on error or non-zero exit_code")`, `test("rejects when the process exits without a result")`, `test("rejects after timeoutMs")`.
  - In `build-live.test.ts`: with `hermesConfig` returning `{provider, model}`, Luis's home agent vendor is `"hermes"`; with it returning `undefined`, Luis is `"claude"` as today; Sofi is `"muse"` only when `museAuthExists("sofi")` is true.
- [ ] **Step 2: Run** `pnpm vitest run tests/adapters/hermes.test.ts tests/scenario/build-live.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `createHermesAgent`: spawn `bin ?? "hermes"` with the args above; `-t` gets the smallest harmless toolset Hermes accepts (check `hermes chat --help` / `hermes tools list`; never web, browser, terminal, file, code_execution, computer_use, delegation, cronjob, memory). Write the prompt to stdin and end it; parse stdout line by line; resolve with `result.text` when `exit_code === 0` and `text` non-empty; reject on `error`, non-zero `exit_code`, any `tool_use`/`tool_result` line (kill the child), exit without result, or timeout (kill). Keep the last 1000 chars of stderr in the error message. Settle once.
  Wiring in `build-live.ts`: Ana → Claude Code home agent (as today when Muse is absent); Luis → Hermes when `hermesConfig()` returns a config, else Claude; Sofi → Muse when `museAuthExists("sofi")`, else Claude. Every one still wrapped in `withFallback` exactly as today. The roster badge shows the vendor.
  README: add "Hermes (opcional)": Jonathan runs `hermes model` himself and picks a provider of his own subscription; then sets `ZEON_HERMES_PROVIDER` and `ZEON_HERMES_MODEL` in `.env.local`. Muse: `MUSE_AUTH_PATH=~/.config/zeon/muse-sofi.json muse login`.
- [ ] **Step 4: Run** `pnpm test`, `pnpm tsc --noEmit`, `pnpm lint` — Expected: all pass.
- [ ] **Step 5: Commit** `git add src/adapters/hermes.ts src/core/protocol.ts src/scenario/build-live.ts app/components/AgentCard.tsx README.md tests/adapters/hermes.test.ts tests/scenario/build-live.test.ts && git commit -m "feat: hermes joins through the embassy tunnel"`
