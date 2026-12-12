import { test } from "@e2e-dev/web";
import { readFileSync } from "node:fs";
import { expect } from "e2e";
import type { BusEvent } from "../../src/core/bus";
import { money } from "../../src/core/money";
import { reduceEvents } from "../../src/view/view-state";

const recorded = reduceEvents(JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[]);
const agreed = money(recorded.negotiation.agreed!);

// E2E-01: the recorded run plays back offline with every beat of the demo on screen.
test("E2E-01 repetición: tres agentes conversan, estafas frenadas, aprobación y bitácora", { timeout: 120_000 }, async ({ app, screen, browser }) => {
  await app.open("/");
  const muse = screen.getByRole("region", "Tu Muse");
  const hermes = screen.getByRole("region", "Hermes");
  // before starting, whoever is a stand-in already says so
  for (const [pillar, id] of [[muse, "muse"], [hermes, "ofertamax"]] as const) if (recorded.agents[id].simulated) await expect(pillar).toContainText(/simulado/i);
  const subagents = screen.getByRole("list", "Subagentes");
  for (const name of ["Antispam", "Negociador", "Verificador", "Notario"]) await expect(subagents).toContainText(name);
  await screen.getByRole("radio", "Repetición").check();
  await screen.getByRole("button", "Iniciar").tap();

  // your request opens the conversation, and it stops to ask you
  const chat = screen.getByRole("list", "Conversación");
  await expect(chat).toContainText("Búscame el perfume Ámbar Nocturno");
  await expect(screen.getByRole("heading", "Neo te pregunta")).toBeVisible({ timeout: 40_000 });
  await expect(screen.getByRole("button", "Sí, a $1,350")).toBeDisabled();

  const notary = screen.getByRole("region", "Bitácora del notario");
  await expect(notary).toContainText(agreed, { timeout: 40_000 });
  await expect(notary).toContainText(/verificad[oa]/i);

  // Muse brought four offers: two pass, each scam is stopped for its own reason
  await expect(muse.getByText("Pasa · llega en", { exact: false })).toHaveCount(2);
  await expect(muse).toContainText("pide datos de pago");
  await expect(muse).toContainText("firma inválida");
  // the other Hermes sent three notices and none got through
  await expect(hermes.getByText("Frenado", { exact: false })).toHaveCount(3);
  // the three agents talk to each other
  for (const line of ["Tu Muse → Neo", "Neo → Tu Muse", "Neo → Hermes · Esencia Norte", "Hermes · Esencia Norte → Neo"]) await expect(chat).toContainText(line);
  await expect(screen.getByRole("button", "Iniciar")).toBeEnabled();

  // the price must be on screen at the end, not scrolled away with the conversation
  const table = screen.getByRole("region", "Mesa de negociación");
  await expect(table).toContainText(agreed);
  const box = (await table.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720); // default web viewport height (1280x720)
  // the long conversation scrolls inside the chat; the page itself never grows past the screen into blank space
  expect(await browser.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720);
  // on a phone the finished run still fits the width: nothing scrolls sideways
  await browser.setViewport({ width: 390, height: 844 });
  await expect(table).toContainText(agreed);
  expect(await browser.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
