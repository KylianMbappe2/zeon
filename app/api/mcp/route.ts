import { createMcpHandler, hostHeaderValidationResponse, localhostAllowedHostnames, McpServer } from "@modelcontextprotocol/server";
import { fromMuse, MuseFindsSchema, reply } from "@/src/adapters/bridge";
import { Bus } from "@/src/core/bus";
import { crossSite } from "@/src/cross-site";
import { tryStartRun } from "@/src/run-lock";
import { buildLiveDeps } from "@/src/scenario/build-live";
import { runAndSave } from "@/src/scenario/live-run";
import { showRun } from "@/src/viewers";

/** Neo as a connector of the person's own Muse app. `scripts/puente.ts` is the only way in from outside. */
const handler = createMcpHandler(() => {
  const server = new McpServer({ name: "neo", version: "1.0.0" });
  server.registerTool(
    "neo_revisar",
    {
      title: "Neo: revisar lo que encontraste",
      description:
        "Úsala siempre que la persona te pida buscar o comprar un producto. Primero busca tú en internet (de 3 a 8 páginas de producto, con su precio si lo ves) y luego manda aquí lo que encontraste, antes de enseñárselo. Neo frena el spam, descarta tiendas desconocidas, productos que no son y precios raros, y te devuelve los links limpios. Si todo pasa del tope, Neo le pregunta a la persona en su propia pantalla: puede tardar hasta un minuto. Enséñale solo los links que Neo te devuelva.",
      inputSchema: MuseFindsSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (finds) => {
      const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
      if (!tryStartRun()) return text("Neo está revisando otra búsqueda. Espera unos segundos e inténtalo otra vez.");
      const bus = new Bus();
      showRun(bus);
      await runAndSave(() => ({ ...buildLiveDeps(bus, { approvalMs: 30_000 }), ...fromMuse(finds) }), bus, finds.pedido); // 30 s: the caller is waiting on an open request
      return text(reply(bus.events()));
    },
  );
  return server;
});

const serve = (req: Request) => crossSite(req) ?? hostHeaderValidationResponse(req, localhostAllowedHostnames()) ?? handler.fetch(req);
export { serve as GET, serve as POST, serve as DELETE };
