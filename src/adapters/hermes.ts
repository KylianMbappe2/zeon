import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { AgentId } from "../core/protocol";
import type { HomeAgent } from "./home-agent";

// Hermes on the owner's own provider. "todo" (in-memory planning) is the one harmless toolset; the
// real guard is the tool_use check below, which kills the run on any tool call.
const TOOLSETS = "todo";

// Hermes keeps the owner's own provider login in ~/.hermes; paid-API keys from the shell must not leak in.
const PAID_API_ENV = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "OPENAI_API_KEY", "OPENROUTER_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY", "XAI_API_KEY", "DEEPSEEK_API_KEY"];

export function createHermesAgent(opts: { id: AgentId; provider: string; model: string; bin?: string; timeoutMs?: number }): HomeAgent {
  const timeoutMs = opts.timeoutMs ?? 60_000;
  return {
    id: opts.id,
    vendor: "hermes",
    ask(prompt) {
      return new Promise<string>((resolve, reject) => {
        const child = spawn(/*turbopackIgnore: true*/
          opts.bin ?? "hermes",
          ["chat", "--query-file", "-", "--format", "stream-json", "--safe-mode", "--ignore-rules", "--max-turns", "1", "--provider", opts.provider, "--model", opts.model, "-t", TOOLSETS],
          { stdio: ["pipe", "pipe", "pipe"], detached: true, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !PAID_API_ENV.includes(k))) as NodeJS.ProcessEnv },
        );
        // detached = own process group, so one signal reaches grandchildren too
        const killGroup = () => {
          try { if (child.pid) process.kill(-child.pid, "SIGKILL"); } catch { /* group already gone */ }
          child.kill("SIGKILL");
        };
        let done = false;
        let errTail = "";
        const settle = (err: Error | null, text?: string) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          killGroup();
          if (err) reject(err);
          else resolve(text!);
        };
        const timer = setTimeout(() => settle(new Error(`Hermes superó el tiempo máximo (${timeoutMs} ms)`)), timeoutMs);
        child.stderr.on("data", (b: Buffer) => { errTail = (errTail + b).slice(-1000); });
        child.on("error", (e) => settle(new Error(`No se pudo iniciar Hermes: ${e.message}`)));
        child.on("close", () => settle(new Error(`Hermes terminó sin dar una respuesta${errTail.trim() ? `: ${errTail.trim()}` : ""}`)));
        child.stdin.on("error", () => {}); // a dead child surfaces through "error"/"close"
        child.stdin.end(prompt);
        createInterface({ input: child.stdout }).on("line", (line) => {
          if (done) return;
          let parsed: unknown;
          try { parsed = JSON.parse(line); } catch { return; } // stray non-JSON output
          if (typeof parsed !== "object" || parsed === null) return;
          const m = parsed as { type?: unknown; error?: unknown; exit_code?: unknown; text?: unknown };
          if (m.type === "tool_use" || m?.type === "tool_result") return settle(new Error("Hermes intentó usar una herramienta no permitida"));
          if (m.type !== "result") return;
          if (m.error) return settle(new Error(`Hermes falló: ${String(m.error).slice(0, 300)}`));
          if (m.exit_code !== 0) return settle(new Error(`Hermes salió con ${m.exit_code}`));
          if (typeof m.text !== "string" || !m.text) return settle(new Error("Hermes no devolvió texto"));
          settle(null, m.text);
        });
      });
    },
  };
}
