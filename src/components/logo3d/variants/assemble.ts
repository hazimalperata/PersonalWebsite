import { createIntroVariant } from "../introKit";
import { SWEEP_DIR } from "../intros";
import { siteLayoutOptions } from "../siteLayout";
import type { VariantFactory } from "../types";

/**
 * 21 Assemble, the contact section's intro, the mark placed by `siteLayout`. A dark stage; the three pieces of the mark travel in from far away and from different
 * directions while the key light is brought up slowly, they lock with weight, then one band of white light crosses the
 * joined mark and the pearl film wakes behind it; the light eases down to the resting level. Only white light.
 */
export const createSite: VariantFactory = (ctx) =>
  createIntroVariant(ctx, {
    id: 21,
    look: "pearl",
    reveal: "dark",
    revDir: [SWEEP_DIR[0], SWEEP_DIR[1]],
    bandDir: [SWEEP_DIR[0], SWEEP_DIR[1]],
    revSoft: 7,
    wallBehind: true,
    far: 4200,
    layout: siteLayoutOptions,
  });
