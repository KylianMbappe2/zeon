import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";

// No agent steps: the demo has fixed labels, so tests use exact locators and need no model.
export default {
  tests: "tests/e2e/**/*.e2e.ts",
  targets: [
    {
      engine: web(),
      app: {
        url: "http://127.0.0.1:3000",
        command: { executable: "pnpm", args: ["dev"], log: ".e2e/logs/app.log", reuseExisting: true },
      },
    },
  ],
  workers: 1,
} satisfies E2EConfig;
