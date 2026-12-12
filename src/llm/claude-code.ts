import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";
import type { Llm } from "./claude";

export interface ClaudeCodeOptions {
  onThought?: (text: string) => void;
  model?: string;
  /** Built-in tools this call may use besides StructuredOutput; the only one Zeon ever passes is WebSearch. */
  tools?: string[];
  /** What those tools returned, as text. */
  onToolResult?: (text: string) => void;
  command?: string;
  /** Goes before our own args (tests pass a fake CLI script here). */
  args?: string[];
  timeoutMs?: number;
}

const MAX_OUTPUT = 4 * 1024 * 1024;
const MAX_THOUGHT = 400;
const TOOL = "StructuredOutput";

// Claude Code on the user's subscription: one `claude -p` process per call, no tools but
// StructuredOutput (and the ones the caller lists), no settings, no API key. Fails closed on anything unexpected.
export function createClaudeCodeLlm(opts: ClaudeCodeOptions = {}): Llm {
  const timeoutMs = opts.timeoutMs ?? 60_000;
  const extra = opts.tools ?? [];
  const allowed = new Set([TOOL, ...extra]);
  return {
    async structured<T>({ system, user, schema }: { system: string; user: string; schema: z.ZodType<T> }): Promise<T> {
      const tmp = await mkdtemp(join(tmpdir(), "zeon-claude-"));
      try {
        const rules = join(tmp, "reglas.txt");
        await writeFile(rules, system, { mode: 0o600 });
        const env = { ...process.env };
        // Anything that could route the call to a paid API or another provider.
        for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) delete env[k];
        const { $schema: _omit, ...jsonSchema } = z.toJSONSchema(schema); // the CLI cannot resolve the $schema URL
        const child = spawn(/*turbopackIgnore: true*/
          opts.command ?? "claude",
          [
            ...(opts.args ?? []),
            "-p", "--output-format", "stream-json", "--verbose",
            "--json-schema", JSON.stringify(jsonSchema),
            "--tools", extra.join(","), ...(extra.length ? ["--allowedTools", extra.join(",")] : []), "--strict-mcp-config", "--setting-sources", "",
            "--no-session-persistence", "--system-prompt-file", rules,
            "--model", opts.model ?? "sonnet",
          ],
          { cwd: tmp, env, stdio: ["pipe", "pipe", "pipe"] },
        );
        try {
          return await new Promise<T>((resolve, reject) => {
            const timer = setTimeout(() => fail(`Claude Code superó el tiempo máximo (${timeoutMs} ms)`), timeoutMs);
            let bytes = 0;
            let pending = "";
            let ready = false;
            let done = false;
            let errTail = "";
            child.stderr.setEncoding("utf8"); // the decoder keeps characters split across chunks whole
            child.stderr.on("data", (c: string) => {
              errTail = (errTail + c).slice(-1000); // keep draining
              if (/^[\udc00-\udfff]/.test(errTail)) errTail = errTail.slice(1); // do not start on half an emoji
            });
            const flush = () => {
              const text = pending.trim().slice(0, MAX_THOUGHT);
              pending = "";
              if (!text) return;
              try { opts.onThought?.(text); } catch { /* a bad callback must not stall the call */ }
            };
            const fail = (msg: string) => { done = true; reject(new Error(msg)); };

            child.on("error", (e) => fail(`No se pudo iniciar Claude Code: ${e.message}`));
            child.on("close", () => fail(`Claude Code terminó sin dar una respuesta${errTail.trim() ? `: ${errTail.trim()}` : ""}`));
            child.stdin.on("error", () => {}); // a dead child surfaces through "error"/"close"
            child.stdin.end(user);
            child.stdout.on("data", (b: Buffer) => {
              bytes += b.length;
              if (bytes > MAX_OUTPUT) fail("La salida de Claude Code excedió el límite");
            });

            createInterface({ input: child.stdout }).on("line", (line) => {
              if (done) return;
              let m: any; // eslint-disable-line @typescript-eslint/no-explicit-any
              try { m = JSON.parse(line); } catch { return; } // stray non-JSON output
              if (m?.type === "system" && m.subtype === "init") {
                const tools: unknown[] = Array.isArray(m.tools) ? m.tools : [];
                if (m.apiKeySource !== "none") return fail("Claude Code no está usando la suscripción (apiKeySource distinto de none)");
                if (tools.length !== allowed.size || !tools.every((t) => allowed.has(String(t)))) return fail("Claude Code expone una herramienta no permitida");
                ready = true;
              } else if (m?.type === "assistant") {
                if (!ready) return fail("Claude Code respondió sin confirmar su configuración");
                flush(); // the previous text was not the last message: it was a thought
                const blocks: any[] = Array.isArray(m.message?.content) ? m.message.content : []; // eslint-disable-line @typescript-eslint/no-explicit-any
                if (blocks.some((b) => b?.type === "tool_use" && !allowed.has(b.name))) return fail("Claude Code intentó usar una herramienta no permitida");
                const text = blocks.filter((b) => b?.type === "text").map((b) => String(b.text ?? "")).join("");
                pending = text;
                if (blocks.some((b) => b?.type === "tool_use")) flush(); // the answer comes in this message: the text is a thought
              } else if (m?.type === "user" && opts.onToolResult) {
                const blocks: any[] = Array.isArray(m.message?.content) ? m.message.content : []; // eslint-disable-line @typescript-eslint/no-explicit-any
                for (const b of blocks) if (b?.type === "tool_result") opts.onToolResult(typeof b.content === "string" ? b.content : (b.content ?? []).map((c: { text?: string }) => c.text ?? "").join("\n"));
              } else if (m?.type === "result") {
                if (!ready || m.is_error === true || m.subtype !== "success") return fail(`Claude Code falló (${m.subtype ?? "sin subtipo"})`);
                done = true;
                try { resolve(schema.parse(m.structured_output)); } catch (e) { reject(e); }
              }
            });
            child.once("close", () => clearTimeout(timer));
          });
        } finally {
          child.kill("SIGKILL");
        }
      } finally {
        await rm(tmp, { recursive: true, force: true });
      }
    },
  };
}
