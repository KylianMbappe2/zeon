import { test } from "@e2e-dev/web";
import { readFileSync } from "node:fs";
import { expect } from "e2e";
import type { BusEvent } from "../../src/core/bus";
import { reduceEvents } from "../../src/view/view-state";

const agreed = reduceEvents(JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[]).negotiation.agreed;

// E2E-01: the recorded run plays back offline with every beat of the demo on screen.
test("E2E-01 repetición: agentes, bloqueos, aprobación y bitácora", { timeout: 120_000 }, async ({ app, screen }) => {
  await app.open("/");
  // before starting, the network already shows who takes part, with their logos
  await expect(screen.getByRole("list", "Agentes conectados").getByRole("listitem", "spam, Hermes, simulado")).toBeVisible();
  await screen.getByRole("radio", "Repetición").check();
  await screen.getByRole("button", "Iniciar").tap();

  const agents = screen.getByRole("region", "Agentes").getByRole("listitem");
  await expect(agents).toHaveCount(6);

  await expect(screen.getByRole("heading", "Tu embajada te pregunta")).toBeVisible({ timeout: 30_000 });
  await expect(screen.getByRole("button", "Sí, acepto $350")).toBeDisabled();

  const notary = screen.getByRole("region", "Bitácora del notario");
  await expect(notary).toContainText(`$${agreed}`, { timeout: 40_000 });
  await expect(notary).toContainText(/verificad[oa]/i);

  await expect(screen.getByText("Bloqueado en la puerta", { exact: false })).toHaveCount(2);
  await expect(screen.getByText("no es tu contacto · pide datos de pago · intento de manipulación")).toBeVisible();
  await expect(screen.getByText("firma inválida · no es tu contacto · pide datos de pago · intento de manipulación")).toBeVisible();

  // the intruders are a Hermes agent and a Muse agent, shown as simulated around the embassy
  const network = screen.getByRole("list", "Agentes conectados");
  await expect(network.getByRole("listitem", "spam, Hermes, simulado")).toBeVisible();
  await expect(network.getByRole("listitem", "impostor, Muse, simulado")).toBeVisible();
  await expect(screen.getByRole("button", "Iniciar")).toBeEnabled();

  // the 7-step flow at the top ends with every step done
  const flow = screen.getByRole("list", "Flujo de la cena");
  await expect(flow.getByText("hecho")).toHaveCount(7);

  // the table must be on screen at the end, not scrolled away with the timeline
  const table = screen.getByRole("region", "Mesa de negociación");
  await expect(table).toContainText(`$${agreed}`);
  const box = (await table.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720); // default web viewport height (1280x720)
});
