import { randomUUID } from "node:crypto";
import { money } from "../money";

export interface Order {
  shop: string;
  product: string;
  price: number;
}

export interface OrderDb {
  create(o: Order): Promise<string>;
  get(id: string): Promise<Order | undefined>;
}

/** In-memory twin of the Postgres table, for tests. */
export function createOrderDb(): OrderDb {
  const rows = new Map<string, Order>();
  return {
    async create(o) {
      const id = randomUUID();
      rows.set(id, { ...o });
      return id;
    },
    async get(id) {
      return rows.get(id);
    },
  };
}

export async function verifyOrder(db: OrderDb, id: string, expected: Order): Promise<{ ok: boolean; detail: string }> {
  const o = await db.get(id);
  if (!o) return { ok: false, detail: `el pedido ${id} no existe` };
  if (o.shop !== expected.shop || o.product !== expected.product) return { ok: false, detail: `el pedido es de ${o.product} en ${o.shop}` };
  if (o.price !== expected.price) return { ok: false, detail: `el pedido cobra ${money(o.price)}, no ${money(expected.price)}` };
  return { ok: true, detail: `${o.product} · pedido ${id.slice(0, 8)}` };
}
