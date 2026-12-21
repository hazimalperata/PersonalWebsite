import type { Page } from "@playwright/test";

/**
 * Waits until the page has stopped moving, so a scan or a screenshot never samples a half-faded colour:
 *  - on the home page with motion allowed, the hero's entrance timeline sets `data-drawn` on `#top` when it ends
 *    (a fixed signal, not a guess about timing);
 *  - every finite CSS animation (the station page choreography) is awaited through its own `finished` promise,
 *    repeatedly, until none is left running. Looping animations are ignored.
 */
export async function waitForSettled(page: Page) {
  await page.waitForLoadState("networkidle");
  const motion = await page.evaluate(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (motion && (await page.locator("#top.tn-hero").count()) > 0) {
    await page.locator("#top.tn-hero[data-drawn]").waitFor({ state: "attached" });
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 20; i++) {
      const running = document
        .getAnimations()
        .filter(
          (a) =>
            a.timeline instanceof DocumentTimeline && // scroll-linked animations never finish
            a.playState === "running" &&
            a.effect?.getTiming().iterations !== Infinity,
        );
      if (running.length === 0) return;
      await Promise.allSettled(running.map((a) => a.finished));
    }
  });
}
