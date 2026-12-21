import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lineDefs } from "@/data/lines";
import { networkDef, offNetwork } from "@/data/network";
import { routing } from "@/i18n/routing";
import { getProjectSlugs } from "./content";
import { loadNetwork } from "./network";

const root = process.cwd();
const onNetwork = networkDef.flatMap((n) => n.stations.map((s) => s.slug));

function messages(locale: string) {
  return JSON.parse(readFileSync(path.join(root, "messages", locale, "transit.json"), "utf8")) as {
    lines: Record<string, { name: string; need: string; blurb: string; tag: string; tagShort: string }>;
    stations: Record<string, { short: string }>;
  };
}

describe("network", () => {
  it("every line has at least one station", () => {
    for (const def of lineDefs) {
      const entry = networkDef.find((n) => n.line === def.id);
      expect(entry?.stations.length ?? 0, def.id).toBeGreaterThan(0);
    }
    expect(networkDef.map((n) => n.line)).toEqual(lineDefs.map((l) => l.id));
  });

  it("every station slug has an English content file", async () => {
    const slugs = await getProjectSlugs();
    for (const slug of [...onNetwork, ...offNetwork]) expect(slugs, slug).toContain(slug);
    expect(new Set(onNetwork).size).toBe(onNetwork.length);
  });

  it("every content file is on a line or in offNetwork", async () => {
    // content.test.ts writes short-lived `zz-*` fixture files into the same folder while the suites run in parallel
    const slugs = (await getProjectSlugs()).filter((s) => !s.startsWith("zz-"));
    const known = new Set([...onNetwork, ...offNetwork]);
    const missing = slugs.filter((s) => !known.has(s));
    expect(missing, `add these to src/data/network.ts: ${missing.join(", ")}`).toEqual([]);
  });

  it("every image and clip file of the network exists under public", () => {
    const files: string[] = [];
    for (const { stations } of networkDef) {
      for (const s of stations) {
        for (const img of s.images) files.push(img.src);
        if (s.clip) files.push(s.clip.src, s.clip.poster);
      }
    }
    for (const f of files) expect(existsSync(path.join(root, "public", f)), f).toBe(true);
  });

  it("a Turkish network has Turkish text and a title for every station", async () => {
    const tr = await loadNetwork("tr");
    const stations = tr.lines.flatMap((l) => l.stations);
    expect(stations.length).toBe(onNetwork.length);
    for (const s of stations) {
      expect(s.title.trim(), s.slug).not.toBe("");
      expect(s.summary.trim(), s.slug).not.toBe("");
    }
    // every project on the network has a Turkish page now; a new English-only one shows up here by name
    expect(stations.filter((s) => s.fallback).map((s) => s.slug)).toEqual([]);
    const en = await loadNetwork("en");
    expect(en.lines.flatMap((l) => l.stations).every((s) => !s.fallback)).toBe(true);
  });

  it("both locales have a short label and a line name for every id", async () => {
    for (const locale of routing.locales) {
      const m = messages(locale);
      for (const def of lineDefs) {
        const l = m.lines[def.id];
        for (const key of ["name", "need", "blurb", "tag", "tagShort"] as const) {
          expect(l?.[key]?.trim(), `${locale} ${def.id}.${key}`).toBeTruthy();
        }
      }
      for (const slug of onNetwork) expect(m.stations[slug]?.short?.trim(), `${locale} ${slug}`).toBeTruthy();
      const network = await loadNetwork(locale);
      expect(network.lines.map((l) => l.id)).toEqual(lineDefs.map((l) => l.id));
    }
  });

  it("builds links from store pages, or from the plain link when a project has no store page", async () => {
    const en = await loadNetwork("en");
    const all = en.lines.flatMap((l) => l.stations);
    const dremly = all.find((s) => s.slug === "dremly");
    expect(dremly?.links.map((l) => l.kind)).toEqual(["appStore", "googlePlay"]);
    const lonesome = all.find((s) => s.slug === "lonesome");
    expect(lonesome?.links.map((l) => l.kind)).toEqual(["visit"]);
    expect(all.find((s) => s.slug === "lonesome")?.clip?.label).toBeTruthy();
  });
});
