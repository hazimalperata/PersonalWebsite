import { expect, test, type Page } from "@playwright/test";

// The 3D mark behind the contact section: code requested only near the section, canvas after, copy never covered, and
// the flat mark with reduced motion. Headless Chromium needs the software GL flags to get a WebGL context.
test.setTimeout(90_000);
test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } });

const noise = /insights|Failed to load resource/;

function watch(page: Page) {
  const errors: string[] = [];
  const withThree: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !noise.test(m.text())) errors.push(m.text());
  });
  page.on("response", async (r) => {
    if (!/\.js(\?|$)/.test(r.url())) return;
    try {
      if (/WebGLRenderer|logo3d-intro-v1/.test(await r.text())) withThree.push(r.url());
    } catch {
      /* a response that was replaced mid-navigation */
    }
  });
  return { errors, withThree };
}

async function toContact(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const r = document.querySelector("#contact")!.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + r.top - 60, behavior: "instant" });
    });
    await page.waitForTimeout(400);
  }
}

/** The boxes of the lines of text itself (a block's own box can be wider than its words). */
async function textBoxes(page: Page, sel: string) {
  return page.evaluate((s) => {
    const el = document.querySelector(s)!;
    const r = document.createRange();
    r.selectNodeContents(el);
    return [...r.getClientRects()].map((q) => ({ x: q.x, y: q.y, width: q.width, height: q.height }));
  }, sel);
}

const hit = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const path of ["/", "/tr"]) {
  test(`${path}: no three or logo code before the contact section is near, then the canvas runs without errors`, async ({ page }) => {
    const w = watch(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    expect(w.withThree).toEqual([]);
    await expect(page.locator("#contact canvas")).toHaveCount(0);
    await toContact(page);
    try {
      await expect(page.locator("#contact canvas")).toHaveCount(1, { timeout: 30_000 });
    } catch (e) {
      // name the cause: a WebGL context the software renderer could not create under load, or a chunk that failed
      const flat = await page.locator("#contact .tn-cmark-flat").count();
      throw new Error(`${(e as Error).message}\nflat mark: ${flat}\nconsole: ${w.errors.join(" | ") || "(none)"}`);
    }
    expect(w.withThree.length).toBeGreaterThan(0);
    // the intro has started: the canvas replaced the flat mark
    await expect(page.locator("#contact .tn-cmark[data-live]")).toHaveCount(1, { timeout: 45_000 });
    await expect(page.locator("#contact .tn-cmark")).toHaveAttribute("aria-hidden", "true");
    expect(w.errors).toEqual([]);
  });

  test(`${path}: heading, text and buttons stay visible and clear of the mark`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await toContact(page);
    await expect(page.locator("#contact canvas")).toHaveCount(1, { timeout: 30_000 });
    const mark = await page.locator("#contact .tn-cmark-flat").boundingBox();
    expect(mark).not.toBeNull();
    // the mark's own box is the flat mark's box (same placement as the 3D mark, drawn a little smaller than its square)
    const inner = { x: mark!.x + mark!.width * 0.12, y: mark!.y + mark!.height * 0.05, width: mark!.width * 0.76, height: mark!.height * 0.9 };
    const copy = ["#contact-h", "#contact .tn-contact-sub", '#contact a[href^="mailto:"]', "#contact a[download]"];
    for (const sel of copy) {
      const el = page.locator(sel).first();
      await expect(el).toBeVisible();
      const boxes = sel.startsWith("#contact a") ? [(await el.boundingBox())!] : await textBoxes(page, sel);
      expect(boxes.length).toBeGreaterThan(0);
      for (const box of boxes) expect(hit(box, inner), `${sel} must not intersect the mark`).toBe(false);
    }
  });
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("no canvas, the flat mark is shown, no code for three is requested", async ({ page }) => {
    const w = watch(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await toContact(page);
    await page.waitForTimeout(2500);
    await expect(page.locator("#contact canvas")).toHaveCount(0);
    await expect(page.locator("#contact svg.tn-cmark-flat")).toBeVisible();
    await expect(page.locator("#contact svg.tn-cmark-flat")).toHaveCSS("opacity", "1");
    expect(w.withThree).toEqual([]);
    expect(w.errors).toEqual([]);
  });
});
