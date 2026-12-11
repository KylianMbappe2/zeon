# Puente Claude Code · diseño corto

**Fecha:** 2026-12-11 · **Aprobado por Jonathan:** sí ("si dale"), 2026-12-11 · **Entrega:** sábado 2026-12-12 antes de las 14:00.

## Intención

Que los agentes piensen de verdad durante la demo **sin pagar API**: cada uno corre de fondo como un proceso `claude` (Claude Code) con la suscripción de Jonathan, bajo las reglas de Zeon, y la pantalla deja ver el flujo de la negociación (pensamientos y precios). Mismo patrón que `Aelyr agent/aelyr/packages/agent/src/runtimes/claude-code.ts`.

## Metas / no metas / anti-metas

- Metas: runtime `claude -p` de fondo; pensamientos visibles por agente; "Mesa de negociación"; repetición regrabada con Claude real.
- No metas: Python/LangGraph (Jonathan lo pidió; ver Enfoques), terminales visibles en la pantalla, agente pi de Deska.
- Anti-metas: cobrar API por accidente; darle terminal/archivos a un agente que lee texto de desconocidos; romper la Repetición.

## Enfoques

| Enfoque | Costo | Decisión |
|---|---|---|
| **A. `claude -p --output-format stream-json` de fondo (como Aelyr), TypeScript** | Un adaptador + cableado; probado: 2,2 s por llamada, `apiKeySource: "none"` | **Elegido** |
| B. Agente pi de Deska en modo RPC | Usar la suscripción desde un programa de terceros (dudoso con los términos), más piezas | Descartado |
| C. Terminales visibles (PTY + xterm) | Leer decisiones de una TUI es frágil; 1,5 días | Descartado |
| D. Python + LangGraph | Segundo lenguaje y proceso; el diseño original ya lo descartó; en Aelyr (ADR-0031) LangGraph quedó fijado pero sin usar y se pasó a TS con suscripciones | **Ruling de Claude, pendiente de confirmar con Jonathan**: no se hace esta noche; se puede envolver el runtime A después (3–4 h) |

## Lo decidido

- `createClaudeCodeLlm({ onThought, model?, command?, args?, timeoutMs? }): Llm` en `src/llm/claude-code.ts`.
  - Args: `-p --output-format stream-json --verbose --json-schema <esquema zod→JSON> --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --system-prompt-file <SKILL.md en tmp 0600> --model sonnet`; la petición por stdin.
  - cwd: carpeta temporal aislada (se borra); env sin `ANTHROPIC_API_KEY` ni `ANTHROPIC_AUTH_TOKEN`.
  - **Falla cerrada:** `system/init` con `apiKeySource !== "none"`, o herramientas distintas de `StructuredOutput`, o `tool_use` de otra herramienta ⇒ mata el proceso y lanza error (entra el respaldo).
  - Texto del asistente antes de la salida ⇒ `onThought(texto ≤ 400 car.)`.
  - `result.subtype === "success"` ⇒ `structured_output` validado con el esquema zod; si no, error.
  - Tiempo máximo 60 s ⇒ mata y lanza error. Salida > 4 MiB ⇒ mata.
- Evento de bus `thinking` `{ actor, data: { text } }`; `TacosDeps.llmFor(p)` ya existe (commit "per-embassy model").
- `build-live`: `llmFor(p)` = runtime con `onThought` que emite `thinking` para `p`; portero de Ana con `llmFor("ana")`; Sofi = `createClaudeHomeAgent` sobre `llmFor("sofi")`; Ana y Luis = Muse si existe `~/.config/zeon/muse-<p>.json`, si no Claude Code (vendor "claude").
- Vista: fila "💭 <Agente> piensa" por cada `thinking`; estado de la tarjeta "pensando…"; panel **Mesa de negociación** (pide $X, límite de Ana desde `roster.limitPerPerson`, ofertas de Ana, acuerdo y verificación).
- Límite de uso: válido para la demo de Jonathan en su equipo con su sesión; un producto para terceros necesitaría clave de API.

## Para el constructor

Detalles de estilo del panel, textos exactos de las filas, y cómo se recorta un pensamiento largo.
