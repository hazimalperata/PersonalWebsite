import { expect, test, type Page } from "@playwright/test";

const SECTIONS = ["range", "work", "about", "ai", "contact"];
const LOCALES = [
  ["/", "en"],
  ["/tr", "tr"],
] as const;

/** Page errors only; the known analytics request is not served locally. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/insights|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

for (const [path, lang] of LOCALES) {
  test(`home ${path}: sections, a single h1, no overflow, no page errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toHaveCount(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test(`home ${path}: the name reads HAZIM ALPER ATA, whatever the language`, async ({ page }) => {
    await page.goto(path);
    // innerText applies text-transform, so this is what the visitor sees
    await expect(page.locator(".tn-eyebrow b")).toHaveText("HAZIM ALPER ATA");
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/HAZİM/);
  });

  test(`home ${path}: gallery link reaches /gallery`, async ({ page, request }) => {
    await page.goto(path);
    const link = page.locator('header a[href$="/gallery"]').first();
    const href = await link.getAttribute("href");
    expect(href).toMatch(/\/gallery$/);
    expect(href?.startsWith(lang === "tr" ? "/tr/" : "/")).toBe(true);
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
  });
}

test("home: turkish page has Turkish text and leaks no message keys", async ({ page }) => {
  await page.goto("/tr");
  const text = await page.locator("body").innerText();
  expect(text).toMatch(/[ğş]/);
  // a missing message renders as its key path, e.g. "home.hero.title"
  const keyPath = /(?:^|[>\s"'])(home|common|nav|project|a11y|footer|gallery|transit|notFound|meta)\.[a-z][A-Za-z]*(?:\.[A-Za-z]+)*(?=[<\s"'])/;
  expect(text).not.toMatch(keyPath);
  const html = (await page.content()).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
  expect(html.match(new RegExp(`>[^<]*${keyPath.source}`))).toBeNull();
});

test("home: locale switch goes from /tr to the unprefixed home", async ({ page }) => {
  await page.goto("/tr");
  await page.getByRole("link", { name: "English" }).or(page.getByRole("button", { name: "English" })).first().click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test.describe("home hero layout", () => {
  for (const [path] of LOCALES) {
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
      [1024, 768],
      [768, 1024],
      [390, 844],
    ] as const) {
      test(`${path} at ${w}x${h}: the headline and the map never touch; the map is the hero on a wide screen`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "sizes are set explicitly on the desktop project");
        await page.setViewportSize({ width: w, height: h });
        await page.goto(path);
        await page.waitForTimeout(2800);
        const g = await page.evaluate(() => {
          const rect = (el: Element) => {
            const r = el.getBoundingClientRect();
            return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
          };
          const hero = document.querySelector("#top")!;
          const map = [...document.querySelectorAll<SVGSVGElement>(".tn-hero-map svg.tn-map")].find((m) => m.getClientRects().length > 0)!;
          const h1 = document.querySelector(".tn-h1")!;
          // the words themselves, not the box: a word wider than its column would show here
          const words = [...h1.querySelectorAll(".w")].map(rect);
          return { hero: rect(hero), map: rect(map), h1: rect(h1), words, vh: window.innerHeight };
        });
        const clear = (b: { l: number; t: number; r: number; b: number }) => b.r <= g.map.l - 8 || b.l >= g.map.r || b.b <= g.map.t - 8 || b.t >= g.map.b;
        expect(clear(g.h1), "h1 box vs map").toBe(true);
        for (const word of g.words) expect(clear(word), "a headline word vs map").toBe(true);
        if (w >= 1100) {
          expect(g.map.w / g.hero.w).toBeGreaterThanOrEqual(0.55);
          expect(g.map.h / g.vh).toBeGreaterThanOrEqual(0.5);
        }
      });
    }
  }
});

test.describe("hero headline", () => {
  const FIRST = { "/": "I don’t only build mobile apps.", "/tr": "Sadece mobil uygulama yapmıyorum." } as const;
  const shown = (page: Page) => page.locator(".tn-rot .tn-rp[data-on]").first().innerText();

  for (const [path] of LOCALES) {
    test(`${path}: the emphasised phrase rotates and the heading keeps one stable name`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "timing is checked once, on desktop");
      await page.goto(path);
      await page.locator("#top.tn-hero[data-drawn]").waitFor({ state: "attached" });
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toHaveCount(1);
      await expect(h1).toHaveAccessibleName(FIRST[path]);
      const first = await shown(page);
      await expect.poll(() => shown(page), { timeout: 8000 }).not.toBe(first);
      // the name does not follow the rotation, and the rotating text is hidden from assistive technology
      await expect(h1).toHaveAccessibleName(FIRST[path]);
      expect(await page.locator(".tn-rot").evaluate((el) => !!el.closest("[aria-hidden=true]"))).toBe(true);
    });

    test(`${path}: the headline never changes size while it rotates`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "timing is checked once, on desktop");
      await page.goto(path);
      await page.locator("#top.tn-hero[data-drawn]").waitFor({ state: "attached" });
      const heights = new Set<number>();
      const seen = new Set<string>();
      for (let i = 0; i < 24; i++) {
        heights.add(await page.locator(".tn-h1").evaluate((el) => Math.round(el.getBoundingClientRect().height)));
        seen.add(await shown(page));
        await page.waitForTimeout(400);
      }
      expect(seen.size).toBeGreaterThan(2);
      expect([...heights]).toHaveLength(1);
    });
  }

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    for (const [path] of LOCALES) {
      test(`${path}: nothing rotates, the first phrase shows and the name is the first sentence`, async ({ page }) => {
        await page.goto(path);
        await page.waitForTimeout(500);
        const first = await shown(page);
        await page.waitForTimeout(6500);
        expect(await shown(page)).toBe(first);
        expect(await page.locator(".tn-rot .tn-rp[data-on]").count()).toBe(1);
        await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(FIRST[path]);
      });
    }
  });
});

test.describe("home map overlay", () => {
  test("opens from the header, keeps focus inside, closes on Escape and returns focus; choosing a station brings it on screen", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await page.waitForTimeout(1500);
    await page.locator("#range").scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.querySelector("#range")!.getBoundingClientRect().top + window.scrollY + 40));
    const mapButton = page.getByRole("button", { name: "Map", exact: true });
    await expect(mapButton).toBeVisible();
    await mapButton.click();
    const dialog = page.getByRole("dialog", { name: "Network map" });
    await expect(dialog).toBeVisible();
    // focus moves into the dialog once it has opened
    await expect(page.getByRole("button", { name: "Close map" })).toBeFocused();
    for (let i = 0; i < 70; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(mapButton).toBeFocused();

    await mapButton.click();
    await page.locator("[role=dialog] a.tn-stn[data-slug=lonesome]").locator("visible=true").first().click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const el = document.getElementById("st-lonesome");
          if (!el) return false;
          // the pinned ride marks the station on the stage; the list is on screen when it is scrolled to
          if (el.dataset.on !== undefined) return el.dataset.on === "1";
          const r = el.getBoundingClientRect();
          return r.top < window.innerHeight && r.bottom > 0;
        }),
      )
      .toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("home ride", () => {
  test("desktop: pinned, the change card appears between two lines and the station panels carry their clips", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the pinned ride is the desktop layout");
    const errors = watchErrors(page);
    await page.route("**/*.mp4", (r) => r.abort());
    await page.goto("/");
    await page.waitForTimeout(1500);
    await expect(page.locator(".tn-ride")).toHaveCount(1);
    const top = await page.evaluate(() => document.querySelector("#range")!.getBoundingClientRect().top + window.scrollY);
    const seen = new Set<string>();
    for (let y = top; y < top + 16000 && seen.size < 3; y += 90) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(60);
      const state = await page.evaluate(() => {
        const on = document.querySelector(".tn-sp[data-on='1']");
        return on?.querySelector(".tn-change") ? "card" : on?.id === "st-dremly" ? "dremly" : on?.id === "st-1likte-landing-page" ? "web" : "";
      });
      if (state) seen.add(state);
    }
    expect([...seen].sort()).toEqual(["card", "dremly", "web"]);
    expect(errors).toEqual([]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    for (const [path] of LOCALES) {
      test(`${path}: all 15 stations are in the page, nothing is pinned, no train`, async ({ page }) => {
        const errors = watchErrors(page);
        await page.goto(path);
        await page.waitForTimeout(800);
        const heads = page.locator(".tn-lsec h4");
        await expect(heads).toHaveCount(15);
        for (let i = 0; i < 15; i++) await expect(heads.nth(i)).toBeVisible();
        await expect(page.locator(".tn-lsec h3")).toHaveCount(7);
        await expect(page.locator(".tn-ride, .pin-spacer, .tn-train")).toHaveCount(0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        expect(errors).toEqual([]);
      });
    }
  });
});

test("home mobile menu: Escape closes it and returns focus to the toggle", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "the menu button only exists below the md breakpoint");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Menu" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#mobile-menu")).toBeVisible();
  // move focus into the menu so the test proves focus is brought back, not merely never left
  await page.locator("#mobile-menu a").first().focus();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobile-menu")).toBeHidden();
  await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
});

test.describe("header", () => {
  for (const width of [1040, 1120, 1200, 1280, 1440]) {
    for (const prefix of ["", "/tr"]) {
      test(`${prefix || "/en"} header at ${width}px: nav centred, nothing wraps, overlaps or clips`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "desktop widths");
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`${prefix}/work/dremly`);
        const m = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const links = [...document.querySelectorAll(".tn-nav a")].map((a) => a.getBoundingClientRect().height);
          const hdr = box(".tn-hdr");
          const brand = box(".tn-brand");
          const nav = box(".tn-nav");
          const act = box(".tn-actions");
          return {
            gapL: nav.left - brand.right,
            gapR: act.left - nav.right,
            centre: (nav.left + nav.right) / 2 - (hdr.left + hdr.right) / 2,
            tall: Math.max(...links),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            actRight: act.right,
            hdrRight: hdr.right,
          };
        });
        expect(m.gapL).toBeGreaterThan(24);
        expect(m.gapR).toBeGreaterThan(24);
        expect(Math.abs(m.centre)).toBeLessThan(2);
        expect(m.tall).toBeLessThan(40); // one line
        expect(m.overflow).toBeLessThanOrEqual(0);
        expect(m.actRight).toBeLessThanOrEqual(m.hdrRight);
      });
    }
  }
});
