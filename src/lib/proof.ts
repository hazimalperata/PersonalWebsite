import type { ProjectMeta } from "@/lib/content";

export interface ProofFact {
  id: "apps" | "years";
  value: number;
  suffix: "+" | "";
}

/**
 * The small true facts shown on the site. Derived from content so they cannot drift from the work.
 * `experienceStarts` are "YYYY-MM" strings from the experience list.
 */
export function getProofFacts(projects: ProjectMeta[], experienceStarts: string[]): ProofFact[] {
  const apps = projects.filter((p) => {
    const stores = new Set(p.storeLinks.map((l) => l.store));
    return stores.has("appStore") && stores.has("googlePlay");
  }).length;
  const now = new Date();
  const nowMonths = now.getFullYear() * 12 + now.getMonth();
  // full years since the earliest start month ("YYYY-MM"), so January-March does not read one year too high
  const earliest = Math.min(...experienceStarts.map((s) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)) - 1));
  const years = Math.max(0, Math.floor((nowMonths - earliest) / 12));
  return [
    { id: "apps", value: apps, suffix: "" },
    { id: "years", value: years, suffix: "+" },
  ];
}

export function formatProof(value: number, locale: "en" | "tr"): string {
  return new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { useGrouping: true }).format(value);
}
