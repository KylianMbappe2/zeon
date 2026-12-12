import { expect, test } from "vitest";
import { crossSite } from "../src/cross-site";

const from = (site?: string) => new Request("http://127.0.0.1:3000/api/check", { headers: site ? { "sec-fetch-site": site } : {} });

test("rechaza lo que dispara otra página", () => {
  expect(crossSite(from("cross-site"))?.status).toBe(403);
  expect(crossSite(from("same-site"))?.status).toBe(403); // another local app, on another port
});

test("deja pasar a la propia app, a la barra de direcciones y a curl", () => {
  for (const site of ["same-origin", "none", undefined]) expect(crossSite(from(site))).toBeUndefined();
});
