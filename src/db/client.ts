import postgres, { type Sql } from "postgres";

let sql: Sql | undefined;

export function getSql(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL: levanta Postgres con `pnpm db:up` y ponla en .env.local");
  return (sql ??= postgres(url));
}
