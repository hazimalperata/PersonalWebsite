import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Waits for the finite CSS animations of the load choreography, so nothing is sampled half-faded. */
async function settled(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(
    () =>
      document.getAnimations().filter(
        (a) =>
          a.timeline instanceof DocumentTimeline && // scroll-linked animations never finish
          a.playState === "running" &&
          a.effect?.getTiming().iterations !== Infinity,
      ).length === 0,
    undefined,
    { timeout: 15_000 },
  );
}

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

for (const [prefix, locale] of [
  ["", "en"],
  ["/tr", "tr"],
] as const) {
  for (const slug of ["dremly", "posme", "adventures-of-the-knight", "lonesome", "rommer-hospital-system"]) {
    test(`${prefix}/work/${slug} renders without page errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(`${prefix}/work/${slug}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await settled(page);
      expect(await noOverflow(page)).toBe(true);
      expect(errors).toEqual([]);
    });
  }
}

test("the station sign names the line and marks the current station in the strip", async ({ page }) => {
  await page.goto("/work/posme");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posme");
  const strip = page.getByRole("navigation", { name: "Mobile apps line" });
  await expect(strip).toBeVisible();
  await expect(strip.locator('[aria-current="page"]')).toHaveText("Posme");
  // the other stations of the line are links
  await expect(strip.getByRole("link")).toHaveCount(4);
  await strip.getByRole("link", { name: /Dremly/ }).click();
  await expect(page).toHaveURL(/\/work\/dremly$/);
});

test("the header band takes the colour of the line and goes back to ink off the line", async ({ page }) => {
  const band = () =>
    page.evaluate(() => getComputedStyle(document.querySelector(".tn-hdr")!, "::after").backgroundColor);
  await page.goto("/work/dremly");
  await expect.poll(band).toBe("rgb(228, 0, 43)");
  await page.goto("/work/1likte-landing-page-old");
  await expect.poll(band).toBe("rgb(17, 20, 24)");
});

test("next stop runs to the next station and the previous stop is a link", async ({ page }) => {
  await page.goto("/work/dremly");
  const next = page.getByRole("region", { name: "Next stop" });
  await next.scrollIntoViewIfNeeded();
  await expect(next.getByRole("link", { name: /Posme/ })).toBeVisible();
  await expect(next.getByRole("link", { name: /Previous stop/ })).toBeVisible();
  await next.getByRole("link", { name: /Posme/ }).click();
  await expect(page).toHaveURL(/\/work\/posme$/);
});

test("at the last station of a line it says change here and offers the next line", async ({ page }) => {
  await page.goto("/work/wardrobe-app");
  const next = page.getByRole("region", { name: "Change here" });
  await next.scrollIntoViewIfNeeded();
  await expect(next.getByRole("link", { name: /Websites/ })).toBeVisible();
  await next.getByRole("link", { name: /Websites/ }).click();
  await expect(page).toHaveURL(/\/work\/1likte-landing-page$/);
});

test("a project on no line has no line strip, no next stop and links back to the work section", async ({ page }) => {
  const res = await page.goto("/work/1likte-landing-page-old");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator(".st-strip")).toHaveCount(0);
  await expect(page.locator(".st-next")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /All work/ })).toHaveAttribute("href", "/#work");
});

test("a station shows its clip once: the page body and the lead media never play the same file", async ({ page }) => {
  await page.goto("/work/lonesome");
  await expect(page.locator("main video")).toHaveCount(1);
});

test("a station with a clip plays it up front", async ({ page }) => {
  await page.goto("/work/1likte-seller-panel");
  await expect(page.locator(".st-stage video")).toHaveCount(1);
  await expect(page.locator(".st-stage video")).toHaveAttribute("aria-label", /.+/);
});

test("a station with no screenshots still fills its stage: an explainer scene, never an empty frame", async ({ page }) => {
  await page.goto("/work/rommer-movement-analysis");
  await expect(page.locator(".st-stage video, .st-stage canvas, .st-stage svg[role='img']").first()).toBeVisible();
  await expect(page.locator(".st-stage img")).toHaveCount(0);
});

test("turkish url without turkish text shows the english note and marks the english text", async ({ page }) => {
  // content/projects/1likte-landing-page-old has only an .en.mdx
  const res = await page.goto("/tr/work/1likte-landing-page-old");
  expect(res?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.getByText("Bu sayfa yalnızca İngilizce.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "en");
  await expect(page.locator(".st-body")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: /Tüm işler/ })).toBeVisible();
});

test("a project with Turkish text has no fallback note", async ({ page }) => {
  await page.goto("/tr/work/dremly");
  await expect(page.getByText("Bu sayfa yalnızca İngilizce.")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Mobil uygulamalar hattı" })).toBeVisible();
});

test("on a phone the line strip is a vertical list", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "small-screen layout");
  await page.goto("/work/dremly");
  const dots = await page
    .locator(".st-strip .st-dot")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(dots.length).toBe(5);
  expect([...dots].sort((a, b) => a - b)).toEqual(dots);
  expect(dots[4] - dots[0]).toBeGreaterThan(150);
});

test("on desktop the lead media is large and the strip runs along one row", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "wide layout");
  await page.goto("/work/1likte-seller-panel");
  const stage = await page.locator(".st-stage").boundingBox();
  expect(stage!.height).toBeGreaterThan(page.viewportSize()!.height * 0.45);
  const centres = await page.locator(".st-strip .st-dot").evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return Math.round(r.top + r.height / 2);
    }),
  );
  expect(new Set(centres).size).toBe(1);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("everything is simply there: sign, strip, media, facts and next stop", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/work/1likte-seller-panel");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".st-strip .st-dot")).toHaveCount(2);
    for (const dot of await page.locator(".st-strip .st-dot").all()) {
      expect(await dot.evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
    }
    await expect(page.locator(".st-stage")).toBeVisible();
    expect(await page.locator(".st-stage").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
    await expect(page.getByRole("region", { name: "Facts" })).toBeVisible();
    const next = page.getByRole("region", { name: "Next stop" });
    await next.scrollIntoViewIfNeeded();
    await expect(next.getByRole("link", { name: /Admin Panel/ }).first()).toBeVisible();
    expect(await next.locator(".st-next-link").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
    expect(errors).toEqual([]);
  });
});

for (const path of ["/work/dremly", "/tr/work/rommer-hospital-system", "/work/1likte-landing-page-old"]) {
  test(`no serious a11y violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await settled(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const bad = violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

// ---- the lead stage hugs its media, the right frame per surface ----

/** Empty space between the stage's content box and the pictures inside it, in px (top, bottom, left, right). */
async function stageSlack(page: Page) {
  return page.evaluate(() => {
    const st = document.querySelector(".st-stage")!;
    const r = st.getBoundingClientRect();
    const cs = getComputedStyle(st);
    let top = Infinity;
    let bottom = -Infinity;
    for (const e of st.querySelectorAll("img,video,svg")) {
      const b = e.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      top = Math.min(top, b.top);
      bottom = Math.max(bottom, b.bottom);
    }
    return {
      top: top - r.top - parseFloat(cs.paddingTop),
      bottom: r.bottom - parseFloat(cs.paddingBottom) - bottom,
    };
  });
}

for (const slug of [
  "dremly",
  "posme",
  "1likte-mobile-application",
  "engelsiz-rota",
  "1likte-seller-panel",
  "adventures-of-the-knight",
  "lonesome",
  "rommer-hospital-system",
]) {
  test(`on a phone the stage of ${slug} hugs its media`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "phone layout");
    await page.goto(`/work/${slug}`);
    await settled(page);
    const slack = await stageSlack(page);
    // normal padding is 14px
    expect(slack.top).toBeLessThan(30);
    expect(slack.bottom).toBeLessThan(30);
  });
}

for (const [slug, frame] of [
  ["1likte-mobile-application", ".tn-phone video"],
  ["engelsiz-rota", ".tn-phone video"],
  ["posme", ".tn-phone video"],
  ["rommer-hospital-system", ".tn-phone video"],
  ["adventures-of-the-knight", ".tn-card video"],
  ["1likte-seller-panel", ".tn-browser video"],
  ["1likte-admin-panel", ".tn-browser video"],
] as const) {
  test(`${slug} shows its clip in the frame of its surface`, async ({ page }) => {
    await page.goto(`/work/${slug}`);
    await expect(page.locator(`.st-stage ${frame}`)).toHaveCount(1);
  });
}

