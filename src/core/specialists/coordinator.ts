import { z } from "zod";
import type { Llm } from "../../llm/claude";
import { loadSkill } from "../../llm/skills";
import type { AgentId } from "../protocol";

export class NoCommonSlotError extends Error {
  constructor() {
    super("no hay horarios en común");
  }
}

export function intersectSlots(avail: Record<AgentId, string[]>): string[] {
  const [first = [], ...rest] = Object.values(avail);
  return first.filter((s) => rest.every((list) => list.includes(s))).sort();
}

const PlanSchema = z.object({ slot: z.string(), place: z.string().min(1), why: z.string() });

export async function proposePlan(
  input: { slots: string[]; budgets: number[]; likes: string[][] },
  llm: Llm,
): Promise<{ slot: string; place: string; maxPerPerson: number; why: string; usedFallback: boolean }> {
  if (input.slots.length === 0) throw new NoCommonSlotError();
  const maxPerPerson = Math.min(...input.budgets); // the budget is never the model's call
  try {
    const r = await llm.structured({ system: loadSkill("coordinador"), user: JSON.stringify(input), schema: PlanSchema });
    if (input.slots.includes(r.slot)) return { ...r, maxPerPerson, usedFallback: false };
  } catch {
    // fall through to the deterministic plan
  }
  return { slot: input.slots[0], place: "tacos", maxPerPerson, why: "primer horario libre para todos", usedFallback: true };
}
