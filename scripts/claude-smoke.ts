import { z } from "zod";
import { createClaudeLlm } from "../src/llm/claude";

createClaudeLlm()
  .structured({ system: "Responde solo con el JSON pedido.", user: "Devuelve ok en true.", schema: z.object({ ok: z.boolean() }) })
  .then(console.log, (e) => {
    console.error(e);
    process.exit(1);
  });
