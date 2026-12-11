import { z } from "zod";

export type AgentId = string;
export type Vendor = "muse" | "claude" | "hermes" | "langgraph" | "script";

export interface AgentCard {
  id: AgentId;
  owner: string;
  vendor: Vendor;
  kind: "personal" | "business";
  publicKey: string; // PEM
}

export const EnvoyMessageSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  taskId: z.string(),
  type: z.enum(["request", "propose", "counter", "accept", "reject", "info"]),
  topic: z.enum(["schedule", "reservation", "payment", "other"]),
  body: z.object({
    slots: z.array(z.string()).optional(),
    slot: z.string().optional(),
    place: z.string().optional(),
    pricePerPerson: z.number().optional(),
    partySize: z.number().optional(),
    reservationId: z.string().optional(),
    text: z.string().optional(),
    wants: z.array(z.string()).optional(),
  }),
  sentAt: z.string(),
});
export type EnvoyMessage = z.infer<typeof EnvoyMessageSchema>;

export interface SignedEnvelope {
  message: EnvoyMessage;
  signature: string; // base64
}
