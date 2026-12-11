import { readFileSync } from "node:fs";
import { join } from "node:path";

export function loadSkill(name: string): string {
  const raw = readFileSync(join(process.cwd(), "skills", name, "SKILL.md"), "utf8");
  return raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();
}
