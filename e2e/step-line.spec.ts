import { expect, test, type Page } from "@playwright/test";

// "How I work with AI": the line through the four numbered dots. It runs across on a wide screen and down on a phone.

/** Centres of the dots, and how far the drawn line has got, both along the line and across it. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const steps = [...document.querySelectorAll<HTMLElement>(".tn-svc > li")];
    const box = (el: Element) => el.getBoundingClientRect();
    const dots = steps.map((li) => {
      const r = box(li.querySelector(".tn-svc-dot")!);
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, on: li.dataset.on === "1" };
    });
    const down = Math.abs(dots[0].x - dots[1].x) < 1;
    const bars = steps.slice(0, -1).map((li) => {
      const b = box(li.querySelector(".tn-svc-bar")!);
      const f = box(li.querySelector(".tn-svc-fill")!);
      return down
        ? { from: b.top, to: b.bottom, across: b.x + b.width / 2, drawn: f.bottom }
        : { from: b.left, to: b.right, across: b.y + b.height / 2, drawn: f.right };
    });
    return { dots: dots.map((d) => ({ along: down ? d.y : d.x, across: down ? d.x : d.y, on: d.on })), bars };
  });
}

/** Puts the section at `k` of its own scroll range (0: the line starts, 1: the line is complete). */
async function scrollToProgress(page: Page, k: number) {
  await page.evaluate((v) => {
    const r = document.querySelector(".tn-svc-wrap")!.getBoundingClientRect();
    const start = window.scrollY + r.top - innerHeight * 0.78;
    const end = window.scrollY + r.bottom - innerHeight * 0.62;
    window.scrollTo({ top: start + (end - start) * v, behavior: "instant" });
  }, k);
}

for (const path of ["/", "/tr"]) {
  test(`${path}: the step line runs through the middle of every dot and no dot fills before the line reaches it`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const seen = new Set<number>();
    for (const k of [0.1, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05]) {
      await scrollToProgress(page, k);
      // the state follows the scroll event by a frame
      await page.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok())))));
      const { dots, bars } = await measure(page);
      bars.forEach((b, i) => {
        expect(Math.abs(b.across - dots[i].across), "line and dot share one axis").toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.from - dots[i].along), "a piece starts in the middle of its dot").toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.to - dots[i + 1].along), "and ends in the middle of the next one").toBeLessThanOrEqual(0.5);
        expect(dots[i + 1].on, `dot ${i + 2} at ${k}`).toBe(b.drawn >= dots[i + 1].along - 0.5);
      });
      seen.add(dots.filter((d) => d.on).length);
    }
    expect(Math.max(...seen)).toBe(4);
    expect(seen.size).toBeGreaterThan(2);
  });
}
