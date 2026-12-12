import { test } from "@e2e-dev/web";
import { readFileSync } from "node:fs";
import { expect } from "e2e";
import type { BusEvent } from "../../src/core/bus";
import { reduceEvents } from "../../src/view/view-state";

const agreed = reduceEvents(JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[]).negotiation.agreed;

// E2E-01: the recorded run plays back offline with every beat of the demo on screen.
test("E2E-01 repetición: tres pilares, bloqueos, aprobación y bitácora", { timeout: 120_000 }, async ({ app, screen, browser }) => {
  await app.open("/");
  // before starting, Hermes and Muse already stand beside the embassy, marked as simulated
  const hermes = screen.getByRole("region", "Agente de Hermes");
  const muse = screen.getByRole("region", "Agente de Muse");
  await expect(hermes).toContainText(/simulado/i);
  await expect(muse).toContainText(/simulado/i);
  // the generalist at the firewall works with two subagents
  const subagents = screen.getByRole("list", "Subagentes");
  await expect(subagents).toContainText("Antispam");
  await expect(subagents).toContainText("Negociador");
  await screen.getByRole("radio", "Repetición").check();
  await screen.getByRole("button", "Iniciar").tap();

  // your request opens the conversation
  await expect(screen.getByRole("list", "Conversación")).toContainText("Organiza algo con Luis y Sofi");

  await expect(screen.getByRole("heading", "Tu embajada te pregunta")).toBeVisible({ timeout: 30_000 });
  await expect(screen.getByRole("button", "Sí, acepto $350")).toBeDisabled();

  const notary = screen.getByRole("region", "Bitácora del notario");
  await expect(notary).toContainText(`$${agreed}`, { timeout: 40_000 });
  await expect(notary).toContainText(/verificad[oa]/i);

  // each intruder is stopped at the door, in its own pillar
  await expect(screen.getByText("Bloqueado en la puerta", { exact: false })).toHaveCount(2);
  await expect(hermes).toContainText(/bloqueado en la puerta/i);
  await expect(hermes.getByText("no es tu contacto · pide datos de pago · intento de manipulación")).toBeVisible();
  await expect(muse.getByText("firma inválida · no es tu contacto · pide datos de pago · intento de manipulación")).toBeVisible();
  // the antispam subagent labelled each one, and the negotiator thought out loud in the chat
  await expect(hermes).toContainText("Subagente antispam:");
  await expect(muse).toContainText("Subagente antispam:");
  await expect(screen.getByRole("list", "Conversación")).toContainText("Subagente negociador");
  await expect(screen.getByRole("button", "Iniciar")).toBeEnabled();

  // the price must be on screen at the end, not scrolled away with the conversation
  const table = screen.getByRole("region", "Mesa de negociación");
  await expect(table).toContainText(`$${agreed}`);
  const box = (await table.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720); // default web viewport height (1280x720)
  // the long conversation scrolls inside the chat; the page itself never grows past the screen into blank space
  expect(await browser.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720);
  // on a phone the finished run still fits the width: nothing scrolls sideways
  await browser.setViewport({ width: 390, height: 844 });
  await expect(table).toContainText(`$${agreed}`);
  expect(await browser.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
