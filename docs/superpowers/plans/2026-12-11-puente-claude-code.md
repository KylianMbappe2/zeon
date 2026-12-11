# Puente Claude Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Los agentes piensan con Claude Code de fondo (suscripción, sin API) y la pantalla muestra sus pensamientos y la mesa de negociación.

**Architecture:** Un `Llm` nuevo lanza `claude -p --output-format stream-json` por llamada, aislado y fallando cerrado; `build-live` crea uno por embajada (`llmFor`) que emite eventos `thinking`; la vista los pinta y añade la Mesa de negociación. Tareas 1 y 2 van en paralelo; 3 depende de 1; 4 de todas.

**Tech Stack:** TypeScript estricto, Next 16, zod 4 (`z.toJSONSchema`), Vitest, `node:child_process`, `claude` 2.1.345.

**Spec:** `docs/superpowers/specs/2026-12-11-puente-claude-code-design.md` (y el original `2026-12-10-embajada-design.md`).

## Global Constraints

- Sin dependencias nuevas. Nunca llaves en el repo. Sin push.
- La app corre con Node 22.22.0; e2e con `PATH=$HOME/.nvm/versions/node/v24.19.0/bin:$PATH`.
- Args exactos de `claude`: `-p --output-format stream-json --verbose --json-schema <json> --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --system-prompt-file <ruta> --model sonnet`; petición por stdin.
- Falla cerrada: `apiKeySource !== "none"`, herramientas ≠ `["StructuredOutput"]`, o `tool_use` de otra herramienta ⇒ matar y lanzar error.
- Tiempo máximo por llamada 60 s; salida máxima 4 MiB; pensamiento recortado a 400 caracteres.
- Evento `thinking`: `{ kind: "thinking", actor, data: { text: string } }` (ya existe en `EventKind`).
- No cambiar textos, roles ni aria que usa `tests/e2e/demo.e2e.ts`.

## Review Focus

- `claude` no instalado o sin sesión ⇒ error en segundos (no esperar 60 s) y entra el respaldo. (Tarea 1: prueba "comando inexistente".)
- `ANTHROPIC_API_KEY` en el entorno del servidor ⇒ no llega al proceso hijo. (Tarea 1: prueba de entorno.)
- Proceso colgado ⇒ se mata al vencer el tiempo; no quedan procesos ni carpetas temporales. (Tarea 1: prueba "cuelga".)
- Tres llamadas en paralelo (horarios) ⇒ carpetas temporales distintas, todas borradas. (Tarea 1: prueba en paralelo.)
- Un pensamiento muy largo o con saltos de línea ⇒ fila legible, recortada. (Tarea 2: prueba de recorte.)

---

### Task 1: Runtime Claude Code

**Files:**
- Create: `src/llm/claude-code.ts`
- Create: `tests/helpers/fake-claude.mjs` (reproductor: lee stdin, escribe NDJSON según el escenario `process.argv[2]`, y vuelca `process.env` y su `cwd` a `process.argv[3]` si se da)
- Test: `tests/llm/claude-code.test.ts`

**Interfaces:**
- Consumes: `Llm` de `src/llm/claude.ts` (`structured<T>({ system, user, schema: z.ZodType<T> }): Promise<T>`).
- Produces: `createClaudeCodeLlm(opts?: { onThought?: (text: string) => void; model?: string; command?: string; args?: string[]; timeoutMs?: number }): Llm` — `args` va antes de los args propios (las pruebas pasan `command: process.execPath, args: [fakeClaudePath, escenario, volcado?]`).

- [ ] **Step 1: Escribir las pruebas que fallan** (`tests/llm/claude-code.test.ts`), una por escenario del reproductor:
  - `ok`: init `{apiKeySource:"none", tools:["StructuredOutput"]}`, assistant texto "Pienso abrir bajo." , assistant tool_use StructuredOutput, result success con `structured_output: {offer: 270, message: "¿270?"}` ⇒ resuelve `{offer:270,…}` y `onThought` recibe `"Pienso abrir bajo."` una vez.
  - `apikey`: init con `apiKeySource:"ANTHROPIC_API_KEY"` ⇒ rechaza con mensaje que contiene `"suscripción"`.
  - `tool`: assistant con `tool_use` de `Bash` ⇒ rechaza con `"herramienta"`.
  - `error`: result `{subtype:"error_during_execution", is_error:true}` ⇒ rechaza.
  - `invalid`: structured_output `{offer:"mucho"}` ⇒ rechaza (zod).
  - `hang`: no escribe nada ⇒ con `timeoutMs: 300` rechaza con `"tiempo"` en < 2 s.
  - comando inexistente (`command: "/no/existe/claude"`) ⇒ rechaza en < 2 s.
  - entorno: con `process.env.ANTHROPIC_API_KEY = "x"` el volcado del hijo no tiene `ANTHROPIC_API_KEY` ni `ANTHROPIC_AUTH_TOKEN`; los args incluyen `--setting-sources`, `""`, `--tools`, `--json-schema`, `--system-prompt-file`; `cwd` del hijo ya no existe al terminar.
  - paralelo: 3 llamadas `ok` a la vez ⇒ 3 `cwd` distintos, ninguno existe al terminar.
- [ ] **Step 2:** `pnpm vitest run tests/llm/claude-code.test.ts` ⇒ FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `createClaudeCodeLlm` en `src/llm/claude-code.ts`: `mkdtemp` aislado, reglas en `reglas.txt` modo 0600, `spawn` con env copiado sin `ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN`, `readline` por línea (ignora líneas no JSON), reglas de la Global Constraints, `rm -rf` del tmp en `finally`, `kill` al rechazar. `--json-schema` = `JSON.stringify(z.toJSONSchema(schema))`. El texto del último mensaje del asistente antes del `tool_use` es el pensamiento.
- [ ] **Step 4:** la prueba pasa; `pnpm tsc --noEmit` limpio en estos archivos.
- [ ] **Step 5: Commit** `feat(llm): claude code runtime on the subscription` (solo estos 3 archivos).

### Task 2: Pensamientos y Mesa de negociación en la vista

**Files:**
- Modify: `src/view/view-state.ts`, `app/components/Timeline.tsx`, `app/components/AgentCard.tsx`, `app/page.tsx`
- Create: `app/components/NegotiationTable.tsx`
- Test: `tests/view/view-state.test.ts`

**Interfaces:**
- Consumes: eventos `thinking` (`data.text`), `roster` (`data.agents[].limitPerPerson`, solo Ana), `message` de `topic: "reservation"` con `body.pricePerPerson` (taquería `counter` = pide, Ana `counter` = ofrece, taquería `accept` = acuerdo), `verified`.
- Produces: `ViewState.negotiation: { asked?: number; limit?: number; offers: number[]; agreed?: number; verified: boolean }`; `TimelineItem` con `tone: "thought"` para cada `thinking` (icono 💭, título `"<Nombre> piensa"`, detalle = texto recortado a 280 car. con "…", saltos de línea → espacio); `AgentView.status = "thinking"` para el actor de un `thinking` hasta su siguiente evento.

- [ ] **Step 1: Pruebas que fallan** en `tests/view/view-state.test.ts`: (a) un `thinking` de ana crea fila `tone:"thought"`, título "Ana piensa", y la tarjeta de Ana queda `status:"thinking"`; (b) texto de 600 car. con `\n` ⇒ detalle de ≤ 281 car., sin `\n`, termina en "…"; (c) secuencia roster(límite 300) + taquería pide 350 + Ana ofrece 280 + acepta 280 + verified ⇒ `negotiation` = `{asked:350, limit:300, offers:[280], agreed:280, verified:true}`; (d) sin eventos de reserva ⇒ `negotiation.offers` vacío y `asked` indefinido.
- [ ] **Step 2:** `pnpm vitest run tests/view` ⇒ FAIL.
- [ ] **Step 3: Implementar** en `reduceEvents`; `NegotiationTable` (región accesible "Mesa de negociación", filas: "Tacos El Güero pide", "Tu límite", "Ana ofrece", "Acuerdo" con ✓ verificado; barras proporcionales al máximo; oculta mientras `asked` es indefinido) va arriba de la línea de tiempo en `app/page.tsx`; filas `thought` en `Timeline` con estilo discreto (texto secundario, cursiva) y la tarjeta muestra "pensando…". Usar los tokens de `app/globals.css`.
- [ ] **Step 4:** pruebas de vista pasan; `pnpm tsc --noEmit`, `pnpm lint` sin errores nuevos; e2e `tests/e2e/demo.e2e.ts` sigue verde (servidor ya corriendo en 127.0.0.1:3000).
- [ ] **Step 5: Commit** `feat(ui): agent thinking and negotiation table` (solo estos archivos).

### Task 3: Cableado en vivo

**Files:**
- Modify: `src/scenario/build-live.ts`, `README.md`
- Test: `tests/scenario/build-live.test.ts` (nuevo)

**Interfaces:**
- Consumes: `createClaudeCodeLlm` (Tarea 1), `TacosDeps.llmFor` (ya existe).
- Produces: `buildLiveDeps(bus, opts?: { llmFactory?: (onThought: (t: string) => void) => Llm; museAuthExists?: (p: Person) => boolean })` — por defecto `createClaudeCodeLlm` y `existsSync`.

- [ ] **Step 1: Prueba que falla:** con `llmFactory` falso que llama `onThought("hola")` en cada `structured`, `buildLiveDeps(bus, …).llmFor!("luis").structured(…)` emite `{kind:"thinking", actor:"luis", data:{text:"hola"}}`; con `museAuthExists: () => false` los tres agentes de casa tienen `vendor: "claude"`; con `() => true` Ana y Luis son `"muse"`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (portero = `llmFor("ana")`; Sofi y los sin Muse = `createClaudeHomeAgent` sobre su `llmFor`; `withFallback` 45 s se mantiene). README: quitar la API de pago como requisito; "Claude Code con tu sesión (`claude` instalado y con sesión iniciada)"; nota de uso personal.
- [ ] **Step 4:** suite verde; corrida real: `pnpm tsx --env-file=.env.local scripts/run-console.ts` termina en `done` con al menos un `thinking` y sin `usedFallback` de Sofi.
- [ ] **Step 5: Commit** `feat: live agents think with claude code`.

### Task 4: Regrabar y cerrar

- [ ] **Step 1:** grabar `recordings/demo.json` con una corrida real (Ana dice que no); debe tener ≥ 3 `thinking`, 1 `approval_requested`, 2 `blocked`, `done`.
- [ ] **Step 2:** `tests/recording.test.ts` añade `thinking ≥ 3`; si el precio acordado no es $280, el e2e lee el acuerdo de la grabación (Ruling, el caso E2E-01 conserva su id).
- [ ] **Step 3:** `pnpm test`, e2e, `pnpm build` verdes; pitch: la tabla menciona los pensamientos y la Mesa.
- [ ] **Step 4: Commit** `feat: real-agent recording`; revisión final de la rama.
