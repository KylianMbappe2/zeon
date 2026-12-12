import { crossSite } from "@/src/cross-site";
import { sse, SSE_HEADERS } from "@/src/sse";
import { watchRuns } from "@/src/viewers";

/** The screen listens here for searches that start in the Muse app. */
export async function GET(req: Request) {
  const denied = crossSite(req);
  if (denied) return denied;
  let stop = () => {};
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(": escuchando\n\n")); // opens the connection before the first search
      stop = watchRuns((e) => controller.enqueue(sse(e)));
    },
    cancel: () => stop(),
  });
  return new Response(stream, { headers: SSE_HEADERS });
}
