import { randomUUID } from "node:crypto";
import type { Sql } from "postgres";
import type { OrderDb } from "../core/specialists/verifier";

export function createPgOrderDb(sql: Sql): OrderDb {
  return {
    async create({ shop, product, price }) {
      const id = randomUUID();
      await sql`insert into orders (id, shop, product, price) values (${id}, ${shop}, ${product}, ${price})`;
      return id;
    },
    async get(id) {
      const [row] = await sql<{ shop: string; product: string; price: number }[]>`select shop, product, price from orders where id = ${id}`;
      return row && { ...row };
    },
  };
}
