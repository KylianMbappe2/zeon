// Fake `claude` CLI: node fake-claude.mjs <scenario> [dumpPath] ...real args (ignored)
import { writeFileSync } from "node:fs";

const [scenario, maybeDump] = process.argv.slice(2);
if (maybeDump && !maybeDump.startsWith("-")) {
  writeFileSync(maybeDump, JSON.stringify({ argv: process.argv.slice(2), env: process.env, cwd: process.cwd() }));
}
process.stdin.resume();
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const init = (apiKeySource = "none", tools = ["StructuredOutput"]) =>
  out({ type: "system", subtype: "init", apiKeySource, model: "claude-sonnet-5-5", tools, mcp_servers: [] });
const say = (content) => out({ type: "assistant", message: { content } });
const result = (extra) => out({ type: "result", subtype: "success", is_error: false, duration_ms: 1, ...extra });

process.stdin.on("end", () => {
  if (scenario === "stderr") { process.stderr.write("boom: schema invalido\n"); process.exit(1); }
  if (scenario === "hang") return setInterval(() => {}, 1000);
  process.stdout.write("aviso que no es json\n");
  if (scenario === "apikey") init("ANTHROPIC_API_KEY");
  else init();
  if (scenario === "apikey") return;
  say([{ type: "text", text: "Pienso abrir bajo." }]);
  if (scenario === "tool") return say([{ type: "tool_use", name: "Bash", input: {} }]);
  say([{ type: "tool_use", name: "StructuredOutput", input: {} }]);
  if (scenario === "error") return result({ subtype: "error_during_execution", is_error: true });
  result({ structured_output: scenario === "invalid" ? { offer: "mucho" } : { offer: 270, message: "¿270?" } });
});
