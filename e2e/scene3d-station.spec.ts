import { expect, test, type Page } from "@playwright/test";

// The live system scene on the station page of "Movement analysis for Rommer": on wide viewports only, loaded lazily,
// with the clip as the fallback everywhere else. `three` must never reach a page or a screen that does not show it.
const SLUG = "rommer-movement-analysis";
const noise = /_vercel\/insights/;
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"];

// WebGL in headless Chromium needs software rendering; the clip cannot be decoded and must not be waited for
test.use({ launchOptions: { args: GL } });

/**
 * Collects page errors and the URLs of every script that carries three.js. Chunk file names are hashes, so the URL of
 * a chunk says nothing: the bodies are searched for the library's own message prefix (a string that survives minifying).
 */
function watch(page: Page) {
  const errors: string[] = [];
  const urls: string[] = [];
  const bodies: Array<Promise<void>> = [];
  const threeChunks: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !noise.test(m.text()) && !noise.test(m.location().url) && !/ERR_FAILED/.test(m.text())) errors.push(m.text());
  });
  page.on("request", (r) => urls.push(r.url()));
  page.on("response", (res) => {
    if (res.request().resourceType() !== "script") return;
    bodies.push(
      res
        .text()
        .then((t) => {
          if (t.includes("THREE.WebGLRenderer")) threeChunks.push(res.url());
        })
        .catch(() => {}),
    );
  });
  void page.route("**/*.mp4", (r) => r.abort());
  return {
    errors,
    urls,
    async three() {
      await Promise.all(bodies);
      return threeChunks;
    },
  };
}

test.describe("wide viewport", () => {
  test.skip(({ isMobile }) => isMobile, "wide layout");

  test("the stage shows the live scene once the page is idle: canvas, six pips, the first caption, no video, no errors", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto(`/work/${SLUG}`);
    // until the scene is ready the clip's frame is what is there; then the figure replaces it in the same frame
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".st-stage .s3-stage[data-ready]")).toBeAttached({ timeout: 90_000 });
    await expect(page.locator(".st-stage canvas")).toHaveCount(1);
    await expect(root.locator(".s3-pips button")).toHaveCount(6);
    await expect(root.locator(".s3-beats li")).toHaveCount(6);
    // the story starts at beat one: its caption is the visible one
    await expect(root.locator(".s3-beats li[data-active]")).toContainText("The patient exercises in front of the phone.");
    await expect(page.locator(".st-stage video")).toHaveCount(0);
    // the orange bar and the illustration line of the other stations' stages are still there
    await expect(page.locator(".st-stage .tn-media-cap")).toContainText(/Illustration/i);
    expect((await w.three()).length, "three arrives with the scene").toBeGreaterThan(0);
    expect(w.errors).toEqual([]);
  });

  test("Turkish: the same scene with the Turkish caption", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto(`/tr/work/${SLUG}`);
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(root.locator(".s3-beats li[data-active]")).toContainText("Hasta, telefonun karşısında egzersiz yapar.");
    await expect(root.locator(".s3-pips button")).toHaveCount(6);
    expect(w.errors).toEqual([]);
  });

  test("the picture does not move when the scene replaces the clip", async ({ page }) => {
    test.setTimeout(120_000);
    await page.route("**/*.mp4", (r) => r.abort());
    await page.goto(`/work/${SLUG}`);
    // the card against its stage: the page's own entrance moves the stage, but never the card inside it
    const frame = () =>
      page.evaluate(() => {
        const st = document.querySelector(".st-stage")!.getBoundingClientRect();
        const c = document.querySelector(".st-stage .tn-card")!.getBoundingClientRect();
        return { w: c.width, h: c.height, dx: c.x - st.x, dy: c.y - st.y, stageH: st.height };
      });
    const before = await frame();
    await expect(page.locator(".st-stage .s3-root")).toBeVisible({ timeout: 60_000 });
    const after = await frame();
    for (const k of ["w", "h", "dx", "dy", "stageH"] as const) expect(Math.abs(after[k] - before[k]), k).toBeLessThan(2);
  });

  test("another station page never loads three", async ({ page }) => {
    const w = watch(page);
    await page.goto("/work/dremly");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2500);
    expect(await w.three()).toEqual([]);
    expect(w.urls.filter((u) => /scene3d|three/i.test(u))).toEqual([]);
  });

  test("home to the station and back, with the view transition, raises no error and keeps the home page's clip", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto("/");
    await page.waitForTimeout(1200);
    await page.locator(`a[href="/work/${SLUG}"]`).first().evaluate((a: HTMLElement) => a.click());
    await expect(page).toHaveURL(new RegExp(`/work/${SLUG}$`));
    await expect(page.locator(".st-stage .s3-root")).toBeVisible({ timeout: 60_000 });
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // the home page's station panel still carries the video, never the scene
    await expect(page.locator(".tn-ride .s3-root, .tn-list .s3-root")).toHaveCount(0);
    expect(w.errors).toEqual([]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the scene's flat drawing with the six captions as a list; no canvas, no three", async ({ page }) => {
      const w = watch(page);
      await page.goto(`/work/${SLUG}`);
      const root = page.locator(".st-stage .s3-root");
      await expect(root).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".st-stage canvas")).toHaveCount(0);
      const items = root.locator(".s3-beats[data-mode='list'] li");
      await expect(items).toHaveCount(6);
      for (let i = 0; i < 6; i++) await expect(items.nth(i)).toBeVisible();
      await expect(root.locator(".s3-pips")).toHaveCount(0);
      await page.waitForTimeout(2000);
      expect(await w.three()).toEqual([]);
      expect(w.errors).toEqual([]);
    });
  });
});

test.describe("narrow viewport and phone", () => {
  test("the page shows the video, no canvas, and requests nothing of the scene or three", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "phone layout");
    const w = watch(page);
    await page.goto(`/work/${SLUG}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    await expect(page.locator(".st-stage video")).toHaveCount(1);
    await expect(page.locator(".st-stage canvas")).toHaveCount(0);
    await expect(page.locator(".s3-root")).toHaveCount(0);
    expect(w.urls.filter((u) => /three/i.test(u))).toEqual([]);
    expect(await w.three()).toEqual([]);
    expect(w.urls.filter((u) => /scene3d/i.test(u))).toEqual([]);
    expect(w.errors).toEqual([]);
  });

  test("a desktop browser narrowed below 900px also keeps the video", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "resizes the desktop browser");
    const w = watch(page);
    await page.setViewportSize({ width: 880, height: 900 });
    await page.goto(`/work/${SLUG}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    await expect(page.locator(".st-stage video")).toHaveCount(1);
    await expect(page.locator(".s3-root")).toHaveCount(0);
    expect(await w.three()).toEqual([]);
  });
});

// ---------- the second story: a leave request through the hospital's system (station "Hospital system") ----------
const HSLUG = "rommer-hospital-system";

test.describe("hospital system station, wide viewport", () => {
  test.skip(({ isMobile }) => isMobile, "wide layout");

  test("the phone recording stands in the scene's card, then the live scene takes its place: six pips, first caption, the card does not move", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto(`/work/${HSLUG}`);
    const card = () =>
      page.evaluate(() => {
        const st = document.querySelector(".st-stage")!.getBoundingClientRect();
        const c = document.querySelector(".st-stage .tn-card")!.getBoundingClientRect();
        return { w: c.width, h: c.height, dx: c.x - st.x, dy: c.y - st.y, stageH: st.height };
      });
    const before = await card();
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".st-stage .s3-stage[data-ready]")).toBeAttached({ timeout: 90_000 });
    await expect(page.locator(".st-stage canvas")).toHaveCount(1);
    await expect(root.locator(".s3-pips button")).toHaveCount(6);
    await expect(root.locator(".s3-beats li[data-active]")).toContainText("A staff member asks for leave on their phone.");
    await expect(page.locator(".st-stage video")).toHaveCount(0);
    await expect(page.locator(".st-stage .tn-media-cap")).toContainText(/Illustration with screens of the staff app/i);
    // the body recording sits beside the text on a wide screen; the stage no longer plays the same file, so nothing plays twice
    await expect(page.locator("[data-phone-clip] video")).toHaveCount(1);
    await expect(page.locator("[data-phone-clip]")).toBeVisible();
    await expect(page.locator("video")).toHaveCount(1);
    const after = await card();
    for (const k of ["w", "h", "dx", "dy", "stageH"] as const) expect(Math.abs(after[k] - before[k]), k).toBeLessThan(2);
    expect(w.errors).toEqual([]);
  });

  test("Turkish: the same scene with the Turkish caption", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto(`/tr/work/${HSLUG}`);
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(root.locator(".s3-beats li[data-active]")).toContainText("Bir personel telefonundan izin ister.");
    expect(w.errors).toEqual([]);
  });

  test("the home page's ride keeps the phone recording for this station and never loads the scene", async ({ page }) => {
    const w = watch(page);
    await page.goto("/");
    await page.waitForTimeout(2500);
    await expect(page.locator(".s3-root")).toHaveCount(0);
    expect(await w.three()).toEqual([]);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the flat drawing with six captions as a list; no canvas, no three", async ({ page }) => {
      const w = watch(page);
      await page.goto(`/work/${HSLUG}`);
      const root = page.locator(".st-stage .s3-root");
      await expect(root).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".st-stage canvas")).toHaveCount(0);
      const items = root.locator(".s3-beats[data-mode='list'] li");
      await expect(items).toHaveCount(6);
      for (let i = 0; i < 6; i++) await expect(items.nth(i)).toBeVisible();
      // the real screens are in the flat drawing as images, not as a canvas texture
      expect(await root.locator("svg image").count()).toBeGreaterThanOrEqual(2);
      // the body recording does not autoplay with reduced motion
      await expect(page.locator("[data-phone-clip] video")).toHaveCount(1);
      expect(await page.locator("[data-phone-clip] video").evaluate((v) => (v as HTMLVideoElement).paused)).toBe(true);
      await page.waitForTimeout(1500);
      expect(await w.three()).toEqual([]);
      expect(w.errors).toEqual([]);
    });
  });
});

test.describe("hospital system station, narrow viewport and phone", () => {
  test("keeps the phone recording in its frame, no canvas, nothing of the scene or three requested", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "phone layout");
    const w = watch(page);
    await page.goto(`/work/${HSLUG}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2500);
    await expect(page.locator(".st-stage .tn-phone video")).toHaveCount(1);
    await expect(page.locator(".st-stage canvas")).toHaveCount(0);
    await expect(page.locator(".s3-root")).toHaveCount(0);
    // the body recording is for wide screens only: no element, nothing visible
    await expect(page.locator("[data-phone-clip] video")).toHaveCount(0);
    await expect(page.locator("[data-phone-clip]")).toBeHidden();
    await expect(page.locator("video")).toHaveCount(1);
    expect(w.urls.filter((u) => /scene3d|three/i.test(u))).toEqual([]);
    expect(await w.three()).toEqual([]);
    expect(w.errors).toEqual([]);
  });

  test("a desktop browser narrowed below 900px keeps the phone recording", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "resizes the desktop browser");
    const w = watch(page);
    await page.setViewportSize({ width: 880, height: 900 });
    await page.goto(`/work/${HSLUG}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2500);
    await expect(page.locator(".st-stage .tn-phone video")).toHaveCount(1);
    await expect(page.locator(".s3-root")).toHaveCount(0);
    expect(await w.three()).toEqual([]);
  });
});

// ---------- moved from the removed lab spec: coverage the station pages still need ----------

test.describe("station pages: pips, place tags, reduced-motion captions in both languages", () => {
  test.skip(({ isMobile }) => isMobile, "wide layout");

  test("pips: focus jumps to a beat and holds it, arrow keys move between them, leaving lets the loop go on", async ({ page }) => {
    test.setTimeout(150_000);
    const w = watch(page);
    await page.goto(`/work/${SLUG}`);
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".st-stage .s3-stage[data-ready]")).toBeAttached({ timeout: 90_000 });
    const pips = root.locator(".s3-pips button");
    await expect(pips).toHaveCount(6);
    // each pip is named after its beat
    await expect(pips.first()).toHaveAccessibleName("At home");
    await expect(pips.nth(2)).toHaveAccessibleName("Sent to the hospital");
    await pips.first().focus();
    await expect(root).toHaveAttribute("data-held", "0");
    await page.keyboard.press("ArrowRight");
    await expect(pips.nth(1)).toBeFocused();
    await expect(root).toHaveAttribute("data-held", "1");
    await expect(root).toHaveAttribute("data-beat", "1");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(root).toHaveAttribute("data-held", "3");
    // held: the beat stays put while the scene runs
    await page.waitForTimeout(1500);
    await expect(root).toHaveAttribute("data-beat", "3");
    await page.keyboard.press("End");
    await expect(pips.nth(5)).toBeFocused();
    await expect(root).toHaveAttribute("data-held", "5");
    await page.keyboard.press("ArrowRight");
    await expect(pips.first()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(root).toHaveAttribute("data-held", "0");
    // let go: focus moves on, the hold ends and the story runs on from where it stood
    await page.keyboard.press("End");
    await expect(root).toHaveAttribute("data-held", "5");
    await pips.nth(5).blur();
    await expect(root).not.toHaveAttribute("data-held", /.*/);
    await expect(root).toHaveAttribute("data-beat", "0", { timeout: 30_000 });
    expect(w.errors).toEqual([]);
  });

  test("hospital system: pips named after the leave-request beats, keyboard works, last caption", async ({ page }) => {
    test.setTimeout(120_000);
    const w = watch(page);
    await page.goto(`/work/${HSLUG}`);
    const root = page.locator(".st-stage .s3-root");
    await expect(root).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".st-stage .s3-stage[data-ready]")).toBeAttached({ timeout: 90_000 });
    const pips = root.locator(".s3-pips button");
    await expect(pips).toHaveCount(6);
    await expect(pips.first()).toHaveAccessibleName("A request");
    await expect(pips.nth(2)).toHaveAccessibleName("To the right person");
    await expect(root.locator(".s3-beats li")).toHaveCount(6);
    await pips.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(root).toHaveAttribute("data-held", "1");
    await page.keyboard.press("End");
    await expect(root).toHaveAttribute("data-held", "5");
    await expect(root.locator(".s3-beats li[data-active]")).toContainText("The staff member sees that the leave is approved.");
    expect(w.errors).toEqual([]);
  });

  for (const [name, slug] of [["movement analysis", SLUG], ["hospital system", HSLUG]] as const) {
    test(`${name}: no place tag is ever clipped by the frame over a whole loop`, async ({ page }) => {
      test.setTimeout(180_000);
      watch(page);
      await page.goto(`/work/${slug}`);
      await page.waitForSelector(".st-stage .s3-stage[data-ready]", { timeout: 90_000 });
      const box = page.locator(".st-stage .s3-root .s3-box");
      const tags = box.locator(".s3-place");
      let seen = 0;
      const until = Date.now() + 30_000;
      while (Date.now() < until) {
        const frame = await box.boundingBox();
        for (let i = 0; i < 3; i++) {
          const tag = tags.nth(i);
          const op = Number(await tag.evaluate((el) => getComputedStyle(el).opacity));
          if (op < 0.05) continue;
          const b = await tag.boundingBox();
          expect(b, `tag ${i}`).not.toBeNull();
          seen++;
          expect(b!.x).toBeGreaterThanOrEqual(frame!.x - 0.5);
          expect(b!.y).toBeGreaterThanOrEqual(frame!.y - 0.5);
          expect(b!.x + b!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 0.5);
          expect(b!.y + b!.height).toBeLessThanOrEqual(frame!.y + frame!.height + 0.5);
        }
        await page.waitForTimeout(300);
      }
      expect(seen).toBeGreaterThan(10);
    });
  }

  test.describe("reduced motion, Turkish", () => {
    test.use({ reducedMotion: "reduce" });

    test("movement analysis: the flat drawing with the six Turkish captions as a list", async ({ page }) => {
      const w = watch(page);
      await page.goto(`/tr/work/${SLUG}`);
      const root = page.locator(".st-stage .s3-root");
      await expect(root).toBeVisible({ timeout: 30_000 });
      await expect(root.locator("svg.s3-fb")).toHaveCount(1);
      await expect(page.locator(".st-stage canvas")).toHaveCount(0);
      const items = root.locator(".s3-beats[data-mode='list'] li");
      await expect(items).toHaveCount(6);
      await expect(items.first()).toContainText("Evde");
      await expect(items.nth(2)).toContainText("Telefon sonucu hastaneye gönderir.");
      await page.waitForTimeout(500);
      expect(w.errors).toEqual([]);
    });

    test("hospital system: the flat drawing with the six Turkish captions as a list", async ({ page }) => {
      const w = watch(page);
      await page.goto(`/tr/work/${HSLUG}`);
      const root = page.locator(".st-stage .s3-root");
      await expect(root).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".st-stage canvas")).toHaveCount(0);
      const items = root.locator(".s3-beats[data-mode='list'] li");
      await expect(items).toHaveCount(6);
      await expect(items.first()).toContainText("Bir talep");
      await expect(items.nth(2)).toContainText("Bekleyen talebi yalnızca ilk yönetici görür.");
      await page.waitForTimeout(500);
      expect(w.errors).toEqual([]);
    });
  });
});
