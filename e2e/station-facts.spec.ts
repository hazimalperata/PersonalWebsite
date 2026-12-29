import { expect, test, type Page } from "@playwright/test";

// The facts panel of a station page: beside the lead media and the whole text on a wide screen, between them on a phone.
// dremly: tall media; 1likte-seller-panel: wide media; rommer-hospital-system: live scene; the last one is on no line.
const PAGES = ["/work/dremly", "/tr/work/1likte-seller-panel", "/work/rommer-hospital-system", "/work/1likte-landing-page-old"];

async function boxes(page: Page) {
  return page.evaluate(() => {
    const box = (sel: string) => {
      const r = document.querySelector(sel)!.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
    };
    return { facts: box(".st-facts"), body: box(".st-body"), header: box("header"), vh: innerHeight };
  });
}

/** Scrolls so that the point `k` of the text (0 top, 1 bottom) is in the middle of the screen. */
async function toText(page: Page, k: number) {
  await page.evaluate((v) => {
    const r = document.querySelector(".st-body")!.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height * v - innerHeight / 2, behavior: "instant" });
  }, k);
}

for (const path of PAGES) {
  test(`${path}: the facts stay on screen beside the text down to its end`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "two columns only on a wide screen");
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    for (const k of [0.5, 0.75]) {
      await toText(page, k);
      const b = await boxes(page);
      expect(b.facts.left, "in the column beside the text").toBeGreaterThan(b.body.right - 1);
      expect(b.facts.top, `clear of the header at ${k}`).toBeGreaterThanOrEqual(b.header.bottom);
      expect(b.facts.top, `still on screen at ${k}`).toBeLessThan(b.vh / 2);
    }
    // it lets go with the text and never runs into what follows
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const end = await boxes(page);
    const limit = await page.evaluate(() => document.querySelector(".st-lead")!.getBoundingClientRect().bottom);
    expect(end.facts.bottom).toBeLessThanOrEqual(limit + 1);
  });

  test(`${path}: on a phone the facts come before the text and take the full width`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "phone layout");
    await page.goto(path);
    const b = await boxes(page);
    expect(b.facts.bottom).toBeLessThanOrEqual(b.body.top);
    expect(Math.abs(b.facts.left - b.body.left)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  });
}
