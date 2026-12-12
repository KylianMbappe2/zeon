import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { AgentId } from "./protocol";

export const MandateSchema = z.object({
  owner: z.string(),
  contacts: z.array(z.string()),
  autoLimit: z.number().nonnegative(),
  hardLimit: z.number().nonnegative(),
  autonomy: z.number().min(0).max(1),
});
export type Mandate = z.infer<typeof MandateSchema>;

export function loadMandate(id: AgentId): Mandate {
  return MandateSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "data/mandates", `${id}.json`), "utf8")));
}
