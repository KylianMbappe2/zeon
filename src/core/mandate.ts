import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { AgentId } from "./protocol";

export const MandateSchema = z.object({
  owner: z.string(),
  contacts: z.array(z.string()),
  autoLimitPerPerson: z.number().nonnegative(),
  hardLimitPerPerson: z.number().nonnegative(),
  autonomy: z.number().min(0).max(1),
  preferences: z.object({ places: z.array(z.string()), weekdays: z.array(z.string()) }),
});
export type Mandate = z.infer<typeof MandateSchema>;

export function loadMandate(id: AgentId): Mandate {
  return MandateSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "data/mandates", `${id}.json`), "utf8")));
}
