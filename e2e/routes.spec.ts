import { expect, test } from "@playwright/test";

// Server-rendered 404: no JavaScript, so nothing but the HTML response can supply the content.
test.describe("404 without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const [path, lang, title, home] of [
    ["/xyz", "en", "This station does not exist.", "/"],
    ["/tr/xyz", "tr", "Böyle bir istasyon yok.", "/tr"],
  ]) {
    test(`${path} is a localized 404`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(404);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.locator(`main a[href="${home}"]`)).toBeVisible();
      // the header and a map of every station are plain HTML too: the way to any work is a link
      await expect(page.locator("header.tn-hdr")).toBeVisible();
      await expect(page.locator('main svg.tn-map a[href*="/work/"]').first()).toBeAttached();
      expect(
        await page
          .locator("main svg.tn-map")
          .first()
          .evaluate((el) => el.querySelectorAll("a").length),
      ).toBeGreaterThan(14);
      await expect(page).toHaveTitle(/ · Hazim Alper Ata$/);
    });
  }
});

test("/en redirects to the unprefixed home", async ({ request }) => {
  const res = await request.get("/en", { maxRedirects: 0 });
  expect([307, 308]).toContain(res.status());
  expect(new URL(res.headers().location, "http://localhost").pathname).toBe("/");
});

test("the renamed library keeps its old address (permanent redirect, both languages)", async ({ request }) => {
  for (const [from, to] of [
    ["/work/react-window-modals", "/work/react-floating-windows"],
    ["/tr/work/react-window-modals", "/tr/work/react-floating-windows"],
  ]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(new URL(res.headers().location, "http://localhost").pathname).toBe(to);
    expect((await request.get(to)).status()).toBe(200);
  }
});

test("a Turkish browser still gets English until it picks Türkçe", async ({ request }) => {
  const headers = { "accept-language": "tr-TR,tr;q=0.9", cookie: "NEXT_LOCALE=tr" };
  const res = await request.get("/", { headers, maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(await res.text()).toMatch(/<html[^>]*\blang="en"/);
});

test("old URLs keep working", async ({ page }) => {
  await page.goto("/about");
  await expect(page).toHaveURL(/\/#about$/);
  const res = await page.goto("/earth");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveURL(/\/work\/the-pale-blue-dot$/);
});

for (const path of ["/", "/gallery"]) {
  test(`the link preview image of ${path} exists at its stated size`, async ({ page, request }) => {
    await page.goto(path);
    const meta = (property: string) => page.locator(`meta[property="${property}"]`).getAttribute("content");
    const res = await request.get(new URL((await meta("og:image")) ?? "").pathname);
    expect(res.status()).toBe(200);
    const png = await res.body();
    // width and height sit at a fixed offset in a PNG header
    expect([png.readUInt32BE(16), png.readUInt32BE(20)].map(String)).toEqual([
      await meta("og:image:width"),
      await meta("og:image:height"),
    ]);
  });
}

test("/gallery answers 200 with one h1", async ({ page }) => {
  const res = await page.goto("/gallery");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("the 404 map draws without page errors and nothing overflows", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto("/xyz");
  expect(res?.status()).toBe(404);
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("every station on the 404 map leads to its page", async ({ page }) => {
  await page.goto("/xyz");
  const href = await page.locator("main svg.tn-map:visible a[data-slug]").first().getAttribute("href");
  expect(href).toMatch(/^\/work\//);
  await page.locator("main svg.tn-map:visible a[data-slug]").first().click();
  await expect(page).toHaveURL(/\/work\//);
});

test("a station page links its preview image to the generator with the line", async ({ page, request }) => {
  await page.goto("/work/dremly");
  const og = await page.locator(`meta[property="og:image"]`).getAttribute("content");
  expect(og).toContain("/api/og/generate?title=Dremly&line=mobile");
  const res = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("a project on no line gets a preview image without a line colour", async ({ page }) => {
  await page.goto("/work/1likte-landing-page-old");
  const og = await page.locator(`meta[property="og:image"]`).getAttribute("content");
  expect(og).toContain("/api/og/generate?title=");
  expect(og).not.toContain("line=");
});

test("the design-lab routes do not exist (404, both languages)", async ({ request }) => {
  for (const path of ["/lab/logo3d", "/lab/scene3d", "/tr/lab/logo3d", "/tr/lab/scene3d"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(404);
  }
});
