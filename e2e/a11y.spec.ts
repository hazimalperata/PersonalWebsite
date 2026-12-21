import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForSettled } from "./helpers";

// Serious and critical only. One station page of every surface kind: phone (Dremly), browser (seller panel),
// dashboard (admin panel), system without screens (hospital system), live scene (movement analysis), game (Knight), desktop (Lonesome).
const PATHS = [
  "/",
  "/work/dremly",
  "/work/1likte-seller-panel",
  "/work/1likte-admin-panel",
  "/work/rommer-hospital-system",
  "/work/rommer-movement-analysis",
  "/work/adventures-of-the-knight",
  "/work/lonesome",
  "/gallery",
  "/xyz",
];
const LOCALES = ["", "/tr"];
const urlOf = (locale: string, path: string) => (path === "/" ? locale || "/" : `${locale}${path}`);

async function audit(page: Page) {
  await waitForSettled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

for (const locale of LOCALES) {
  for (const path of PATHS) {
    test(`no serious a11y violations on ${urlOf(locale, path)}`, async ({ page }) => {
      await page.goto(urlOf(locale, path));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await audit(page);
    });
  }
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  for (const locale of LOCALES) {
    for (const path of PATHS) {
      test(`no serious a11y violations on ${urlOf(locale, path)} with reduced motion`, async ({ page }) => {
        await page.goto(urlOf(locale, path));
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await audit(page);
      });
    }
  }
});

for (const locale of LOCALES) {
  test(`the footer name is never uppercased on ${locale || "/en"} pages`, async ({ page }) => {
    const expected = `© ${new Date().getFullYear()} Hazim Alper Ata`;
    for (const path of ["/", "/work/dremly", "/gallery", "/xyz"]) {
      await page.goto(urlOf(locale, path));
      // innerText applies text-transform, so "HAZİM" would show up here
      const shown = await page.locator("footer").evaluate((el) => (el as HTMLElement).innerText);
      expect(shown).toBe(expected);
    }
  });
}
