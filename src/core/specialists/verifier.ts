import { randomUUID } from "node:crypto";

export interface Reservation {
  slot: string;
  partySize: number;
  pricePerPerson: number;
}

export interface ReservationDb {
  create(r: Reservation): Promise<string>;
  get(id: string): Promise<Reservation | undefined>;
}

/** In-memory twin of the Postgres table, for tests. */
export function createReservationDb(): ReservationDb {
  const rows = new Map<string, Reservation>();
  return {
    async create(r) {
      const id = randomUUID();
      rows.set(id, { ...r });
      return id;
    },
    async get(id) {
      return rows.get(id);
    },
  };
}

export async function verifyReservation(
  db: ReservationDb,
  id: string,
  expected: { slot: string; pricePerPerson: number },
): Promise<{ ok: boolean; detail: string }> {
  const r = await db.get(id);
  if (!r) return { ok: false, detail: `la reserva ${id} no existe` };
  if (r.slot !== expected.slot) return { ok: false, detail: `la reserva es para ${r.slot}, no ${expected.slot}` };
  if (r.pricePerPerson !== expected.pricePerPerson) {
    return { ok: false, detail: `la reserva cobra $${r.pricePerPerson}, no $${expected.pricePerPerson}` };
  }
  return { ok: true, detail: `reserva ${id} confirmada para ${r.partySize}` };
}
