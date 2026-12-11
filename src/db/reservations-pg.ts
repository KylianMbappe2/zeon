import { randomUUID } from "node:crypto";
import type { Sql } from "postgres";
import type { ReservationDb } from "../core/specialists/verifier";

export function createPgReservationDb(sql: Sql): ReservationDb {
  return {
    async create({ slot, partySize, pricePerPerson }) {
      const id = randomUUID();
      await sql`insert into reservations (id, slot, party_size, price_per_person) values (${id}, ${slot}, ${partySize}, ${pricePerPerson})`;
      return id;
    },
    async get(id) {
      const [row] = await sql`select slot, party_size, price_per_person from reservations where id = ${id}`;
      return row && { slot: row.slot, partySize: row.party_size, pricePerPerson: row.price_per_person };
    },
  };
}
