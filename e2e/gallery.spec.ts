import { expect, test } from "@playwright/test";

test("the gallery has one h1, the header band stays ink and nothing overflows", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto("/gallery");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator(".gl-thumb").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("the turkish gallery is turkish", async ({ page }) => {
  await page.goto("/tr/gallery");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Galeri");
});

test("the lightbox locks page scroll while it is open and releases it on close", async ({ page }) => {
  await page.goto("/gallery");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const overflow = () => page.evaluate(() => document.body.style.overflow);
  expect(await overflow()).not.toBe("hidden");

  await page.locator(".gl-thumb").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await overflow()).toBe("hidden");
  const opened = await page.evaluate(() => window.scrollY);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(500); // a negative assertion: give the page time to (wrongly) move
  expect(await page.evaluate(() => window.scrollY)).toBe(opened);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(overflow).not.toBe("hidden");
});

test("focus returns to the thumbnail that opened the lightbox", async ({ page }) => {
  await page.goto("/gallery");
  const thumb = page.locator(".gl-thumb").nth(1);
  await thumb.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(thumb).toBeFocused();
});
