import type { EnvoyMessage } from "../core/protocol";
import type { ReservationDb } from "../core/specialists/verifier";

export const TAQUERIA_NAME = "Tacos El Güero";
const LIST_PRICE = 350;
const GROUP_FLOOR = 260; // per person, for groups of GROUP_MIN or more
const GROUP_MIN = 4;

type Reply = Omit<EnvoyMessage, "id" | "from" | "to" | "sentAt">;

/** The restaurant's agent: a fixed business policy, no model. */
export function createTaqueria(db: ReservationDb): { respond(msg: EnvoyMessage): Promise<Reply> } {
  return {
    async respond(msg) {
      const { slot, partySize = 0, pricePerPerson } = msg.body;
      const base = { taskId: msg.taskId, topic: "reservation" as const };
      if (msg.type === "request") {
        return { ...base, type: "counter", body: { slot, partySize, place: TAQUERIA_NAME, pricePerPerson: LIST_PRICE } };
      }
      const acceptable = pricePerPerson !== undefined && (pricePerPerson >= LIST_PRICE || (partySize >= GROUP_MIN && pricePerPerson >= GROUP_FLOOR));
      if (slot && acceptable && ["accept", "counter", "propose"].includes(msg.type)) {
        const reservationId = await db.create({ slot, partySize, pricePerPerson });
        return { ...base, type: "accept", body: { slot, partySize, pricePerPerson, reservationId, place: TAQUERIA_NAME } };
      }
      return { ...base, type: "reject", body: { slot, partySize, pricePerPerson } };
    },
  };
}
