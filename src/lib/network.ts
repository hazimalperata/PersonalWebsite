import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { lineDefs, type LineId } from "@/data/lines";
import {
  networkDef,
  type ClipFile,
  type MediaImage,
  type SceneId,
  type StationDef,
  type Surface,
} from "@/data/network";
import { getProjects, type ProjectKind, type ProjectMeta, type ProjectStatus } from "@/lib/content";

export interface Station {
  slug: string;
  title: string;
  /** Label on the map. */
  short: string;
  kind: ProjectKind;
  status: ProjectStatus;
  summary: string;
  role: string;
  stack: string[];
  year: string;
  platforms: string[];
  surface: Surface;
  images: MediaImage[];
  storeArt: boolean;
  noScreens: boolean;
  /** The live scene of the station's own page (wide viewports), or null. The clip below is its fallback. */
  scene: SceneId | null;
  clip: (ClipFile & { label: string }) | null;
  /** The clip shows sample numbers; the media says so under the frame. */
  sampleData: boolean;
  /** `/work/<slug>`; the locale prefix is added by the i18n `Link`. */
  href: string;
  links: Array<{ kind: "appStore" | "googlePlay" | "visit"; href: string }>;
  /** True when the Turkish page shows the English text (no Turkish file). */
  fallback: boolean;
}

export interface Line {
  id: LineId;
  n: number;
  name: string;
  need: string;
  blurb: string;
  color: string;
  on: string;
  casing: boolean;
  stations: Station[];
  /** Stack names used on this line, unique, in order of first use. */
  stack: string[];
}

export interface Network {
  lines: Line[];
}

interface TransitMessages {
  lines: Record<string, { name: string; need: string; blurb: string }>;
  stations: Record<string, { short: string }>;
  clips: Record<string, string>;
}

async function loadMessages(locale: AppLocale): Promise<TransitMessages> {
  return (await import(`../../messages/${locale}/transit.json`)).default as TransitMessages;
}

function linksOf(meta: ProjectMeta): Station["links"] {
  const links: Station["links"] = meta.storeLinks.map((l) => ({ kind: l.store, href: l.href }));
  // A project with store pages shows those; the plain link is for projects that have no store page.
  if (links.length === 0 && meta.link) links.push({ kind: "visit", href: meta.link });
  return links;
}

function buildStation(def: StationDef, meta: ProjectMeta, messages: TransitMessages): Station {
  const short = messages.stations[def.slug]?.short;
  if (!short) throw new Error(`network: no short label for "${def.slug}" (${meta.locale})`);
  const label = messages.clips[def.slug];
  if (def.clip && !label) throw new Error(`network: no clip description for "${def.slug}" (${meta.locale})`);
  return {
    slug: def.slug,
    title: meta.title,
    short,
    kind: meta.kind,
    status: meta.status,
    summary: meta.summary,
    role: meta.role,
    stack: meta.stack,
    year: meta.year,
    platforms: meta.platforms,
    surface: def.surface,
    images: def.images,
    storeArt: def.storeArt === true,
    noScreens: def.noScreens === true,
    scene: def.scene ?? null,
    clip: def.clip ? { ...def.clip, label } : null,
    sampleData: def.sampleData === true,
    href: `/work/${def.slug}`,
    links: linksOf(meta),
    fallback: meta.fallback,
  };
}

/** Builds the whole network for one locale from the structure file, the content files and the messages. */
export async function loadNetwork(locale: AppLocale): Promise<Network> {
  const [projects, messages] = await Promise.all([getProjects(locale), loadMessages(locale)]);
  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const lines: Line[] = lineDefs.map((def) => {
    const entry = networkDef.find((n) => n.line === def.id);
    const text = messages.lines[def.id];
    if (!entry || !text) throw new Error(`network: line "${def.id}" is missing its stations or its text (${locale})`);
    const stations = entry.stations.map((s) => {
      const meta = bySlug.get(s.slug);
      if (!meta) throw new Error(`network: station "${s.slug}" has no content file`);
      return buildStation(s, meta, messages);
    });
    const stack: string[] = [];
    for (const st of stations) for (const name of st.stack) if (!stack.includes(name)) stack.push(name);
    return { ...def, name: text.name, need: text.need, blurb: text.blurb, stations, stack };
  });
  return { lines };
}

const cache = new Map<AppLocale, Promise<Network>>();

/**
 * The network for a locale. Memoised per process in production (content is read at build and start); in
 * development it is rebuilt on every call so edits to content files show up.
 */
export function getNetwork(locale: AppLocale): Promise<Network> {
  if (process.env.NODE_ENV !== "production") return loadNetwork(locale);
  let hit = cache.get(locale);
  if (!hit) {
    hit = loadNetwork(locale);
    cache.set(locale, hit);
  }
  return hit;
}
