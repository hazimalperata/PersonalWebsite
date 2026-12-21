import { expect, test } from "@playwright/test";
import enTransit from "../messages/en/transit.json";
import trTransit from "../messages/tr/transit.json";
import { networkDef } from "../src/data/network";
import { lineDefs } from "../src/data/lines";
import { profile } from "../src/data/profile";

const SLUGS = networkDef.flatMap((n) => n.stations.map((s) => s.slug));
const LOCALES = [
  ["", "en", enTransit],
  ["/tr", "tr", trTransit],
] as const;

// One test per station and locale: this used to be a single test that loaded 30 pages one after the other inside one
// 60 s budget. Alone that takes about 8 s; in the full suite, next to workers that render WebGL in software, the same
// loop ran past the limit. Now each page has its own budget, and a failure names the page.
test("the network has the fifteen stations this test was written for", () => {
  expect(SLUGS.length, "the network changed: update this test with it").toBe(15);
});

for (const [prefix] of LOCALES) {
  for (const slug of SLUGS) {
    test(`${prefix || "/en"}/work/${slug} has one mailto call to action whose subject names the project`, async ({ page }) => {
      const where = `${prefix}/work/${slug}`;
      const res = await page.goto(where);
      expect(res?.status(), where).toBe(200);
      const links = page.locator(".st-cta a[href^='mailto:']");
      await expect(links, where).toHaveCount(1);
      const title = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
      const url = new URL((await links.getAttribute("href"))!);
      expect(decodeURIComponent(url.pathname)).toBe(profile.email);
      const subject = url.searchParams.get("subject") ?? "";
      // the heading is the project's title; CSS may change its case but not its letters
      expect(subject.toLowerCase(), where).toContain(title.toLowerCase());
      // it sits above the next stop, as one quiet line
      const order = await page.evaluate(() => {
        const cta = document.querySelector(".st-cta")!;
        const next = document.querySelector(".st-next")!;
        return !!(cta.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      expect(order).toBe(true);
    });
  }
}

test("the retired page, which is on no line, has no call to action", async ({ page }) => {
  await page.goto("/work/1likte-landing-page-old");
  await expect(page.locator(".st-cta")).toHaveCount(0);
});

test("the call to action never overflows and stays readable on a narrow screen", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "phone layout");
  for (const prefix of ["", "/tr"]) {
    await page.goto(`${prefix}/work/1likte-seller-panel`);
    const box = await page.locator(".st-cta-p").boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  }
});

for (const [prefix, lang, transit] of LOCALES) {
  test(`${prefix || "/"}: the Range section shows the seven needs in the visitor's words`, async ({ page }) => {
    await page.goto(prefix || "/");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const needs = lineDefs.map((l) => transit.lines[l.id].need);
    expect(needs).toHaveLength(7);
    const list = page.locator("#range .tn-needs");
    await expect(list.locator(".tn-need")).toHaveText(needs);
    // the line name is only the small label
    await expect(list.locator(".tn-need-line")).toContainText(lineDefs.map((l) => transit.lines[l.id].name));
    // once scrolled into view every one of them is fully shown
    await list.scrollIntoViewIfNeeded();
    await expect
      .poll(() => list.locator("li").evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity).join(",")))
      .toBe(Array(7).fill("1").join(","));
  });
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("choosing a need goes to its line", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /a website/ }).click();
    await expect(page).toHaveURL(/#line-web$/);
    const top = await page.evaluate(() => document.getElementById("line-web")!.getBoundingClientRect().top);
    expect(top).toBeLessThan(200);
  });
});
