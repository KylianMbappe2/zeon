import type { Sql } from "postgres";
import type { BusEvent } from "../core/bus";

type Json = Parameters<Sql["json"]>[0];

export async function saveRun(sql: Sql, run: { id: string; mode: "live"; events: BusEvent[] }): Promise<void> {
  await sql`insert into runs (id, mode, events) values (${run.id}, ${run.mode}, ${sql.json(run.events as unknown as Json)})`;
}
