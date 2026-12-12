import type { BusEvent } from "./core/bus";

const encoder = new TextEncoder();
export const sse = (e: BusEvent) => encoder.encode(`data: ${JSON.stringify(e)}\n\n`);
export const SSE_HEADERS = { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" };
