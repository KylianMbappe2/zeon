import { test } from "@e2e-dev/web";
import { readFileSync } from "node:fs";
import { expect } from "e2e";
import type { BusEvent } from "../../src/core/bus";
import { money } from "../../src/core/money";
import { reduceEvents } from "../../src/view/view-state";

const recorded = reduceEvents(JSON.parse(readFileSync("recordings/demo.json", "utf8")) as BusEvent[]);
const request = recorded.timeline.find((i) => i.from === "tu")!.title;
const listings = recorded.timeline.flatMap((i) => i.listing ?? []);
const links = recorded.timeline.flatMap((i) => i.link ?? []);
const deal = recorded.negotiation!;
const price = money(deal.price);

// E2E-01: the recorded run plays back offline with every beat of the demo on screen.
test("E2E-01 repetición: los agentes conversan, spam frenado, negociación, aprobación, link limpio y bitácora", { timeout: 120_000 }, async ({ app, screen, browser }) => {
  await app.open("/");
  const muse = screen.getByRole("region", "Tu Muse");
  const hermes = screen.getByRole("region", "Hermes");
  // before starting, whoever is a stand-in already says so, and both Hermes sleep
  for (const [pillar, id] of [[muse, "muse"], [hermes, "hermes"]] as const) if (recorded.agents[id].simulated) await expect(pillar).toContainText(/simulado/i);
  await expect(hermes).toContainText("Dormido");
  const subagents = screen.getByRole("list", "Subagentes");
  for (const name of ["Antispam", "Negociador", "Comparador", "Notario"]) await expect(subagents).toContainText(name);
  // in live mode the message bar is yours to write in, and it does not send an empty request
  await expect(screen.getByRole("button", "Buscar")).toBeDisabled();
  await screen.getByLabel("Escríbele a tu Muse").fill("Busca una bicicleta");
  await expect(screen.getByRole("button", "Buscar")).toBeEnabled();

  await screen.getByRole("radio", "Repetición").check();
  await screen.getByRole("button", "Reproducir").tap();

  // your request opens the conversation and wakes both Hermes; Neo stops to ask you before it closes the deal
  const chat = screen.getByRole("list", "Conversación");
  await expect(chat).toContainText(request);
  await expect(hermes).toContainText("Despierto", { timeout: 20_000 });
  await expect(screen.getByRole("heading", "Neo te pregunta")).toBeVisible({ timeout: 60_000 });
  await expect(screen.getByRole("button", "Sí, cierra el trato")).toBeDisabled();

  const notary = screen.getByRole("region", "Bitácora del notario");
  await expect(notary).toContainText(price, { timeout: 40_000 });

  // the clean links are in the chat and point to the real pages
  const open = chat.getByRole("link");
  await expect(open).toHaveCount(links.length);
  for (const [i, l] of links.entries()) {
    await expect(open.nth(i)).toContainText(l.price === null ? "precio por confirmar" : money(l.price));
    await expect(open.nth(i)).toHaveAttribute("href", l.url);
  }
  // everything Muse found is in sight; what Neo discarded says why
  await expect(muse.getByText("Pasa", { exact: true })).toHaveCount(listings.filter((l) => !l.reason).length);
  await expect(muse.getByText("Descartado · ", { exact: false })).toHaveCount(listings.filter((l) => l.reason).length);
  await expect(hermes.getByText("Frenado", { exact: false })).toHaveCount(recorded.blockedCount);
  for (const a of Object.values(recorded.agents).filter((a) => a.vendor === "hermes")) await expect(hermes).toContainText(a.owner);
  // the haggling: from the real price to the deal, with the offers in the chat
  await expect(hermes).toContainText(`Trato cerrado · bajó ${money(deal.start - deal.price)}`);
  await expect(chat).toContainText("Nunca digo tu tope");
  // the agents talk to each other
  for (const line of ["Tu Muse → Neo", "Neo → Tu Muse", "Neo → Hermes", "Neo frenó un aviso de Hermes"]) await expect(chat).toContainText(line);
  await expect(screen.getByRole("button", "Reproducir")).toBeEnabled();

  // the last link must be on screen at the end, not scrolled away with the conversation
  const box = (await open.last().boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720); // default web viewport height (1280x720)
  // the long conversation scrolls inside the chat; the page itself never grows past the screen into blank space
  expect(await browser.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(720);
  // on a phone the finished run still fits the width: nothing scrolls sideways
  await browser.setViewport({ width: 390, height: 844 });
  await expect(notary).toContainText(price);
  expect(await browser.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
