# Transit Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Living Signal design with Transit on the whole site (home, station pages, gallery, 404, link previews), in English and Turkish, with the particle engine and commit data removed.

**Architecture:** A server-built `Network` (lines → stations) merges `content/projects` frontmatter, a structural data file and messages; the root layout hands it to a client provider. The prototype's code (`src/lab/d7/` on branch `lab2`) is ported into `src/components/transit/` (shared: map, chrome, media frames) and `src/components/home/` (home sections); station pages reuse the shared parts.

**Tech Stack:** Next.js 16 App Router, React 19, next-intl, Tailwind 4, GSAP 3.15 (ScrollTrigger, DrawSVGPlugin) with `@gsap/react`, next/font (Roboto Flex, Martian Mono), vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-20-transit-site-design.md`. Prototype and its brief: branch `lab2`, `src/lab/d7/`, `src/lab/facts.ts`, `docs/design-lab/2026-12/briefs/7-transit.md`, `docs/design-lab/2026-12/briefs/common.md`.

## Global Constraints

- Branch `transit` (from `signal`). No push, no merge into `signal` or `master`, no `git config`, no `git stash`.
- Only packages already in `package.json`, plus `@gsap/react` (free, already used by the prototype). No paid package, service or font.
- All visitor-facing text lives in `messages/<locale>/<namespace>.json`; no literal text in JSX. `src/i18n/messages.test.ts` keeps `en` and `tr` in step.
- Real content only. No invented numbers, features, screenshots, names. Never "NDA", never GPA. The Rommer app is "Movement analysis for Rommer".
- Existing Turkish project text, gallery alt texts and project statuses are not rewritten. New Turkish interface text is a draft.
- No internal or technical information in visitor-facing text (stack rows and the AI section are the exceptions). Footer is exactly "© 2026 Hazim Alper Ata".
- Colours: paper `#F7F5EF`, ink `#111418`; lines mobile `#E4002B`, web `#0057B8`, panels `#00843D`, systems `#F47B00`, 3d `#6D2077`, games `#F2C200`, tools `#008C95`. No other colour is invented; tints are `color-mix` of these.
- Motion: one gate `useMotionEnabled()` from `src/lib/useMotionEnabled.ts`; GSAP only, no Lenis, no second `requestAnimationFrame` loop; DOM animates `transform` and `opacity` only (SVG stroke drawing and the map camera are the exceptions); nothing scales from 0; determinate fills never overshoot.
- Accessibility: one h1 per page, skip link, visible focus, external links with `target="_blank" rel="noopener noreferrer"` and the hidden `a11y.externalLink` text, decorative SVG and canvases `aria-hidden`.
- Next 16: `params` is awaited; `src/proxy.ts` and `global-not-found` stay. Unsure of an API: read `node_modules/next/dist/docs/`.
- Exit codes are read without a pipe: `yarn gate > gate.log 2>&1; echo EXIT=$?`, then read the log.
- Commit after each working step; messages in the repository's style (`feat: …`, `fix: …`, `chore: …`).

## Review Focus

- A project with no Turkish file (`1likte-admin-panel`, `react-window-modals`, `1likte-landing-page-old`) on a Turkish page: English text is shown and marked `lang="en"`; nothing throws. Test in Task 1 (`network.test.ts`) and Task 3 (e2e).
- A slug that is on no line (`1likte-landing-page-old`): its station page renders without a line, and the map overlay does not list it. Test in Task 3.
- A new project file that nobody added to `src/data/network.ts`: the build must fail loudly in a unit test, not silently drop the project. Test in Task 1.
- Turkish labels are longer than English ones: no label/label or label/line collision on the map at 1440 and 390. Test in Task 1 (geometry test per locale) and checked by eye.
- Reduced motion and no fine pointer: every station, all text and all links are reachable; zero page errors. Test in Task 2 and Task 4 (e2e).

---

### Task 1: Foundation: theme, network model, shared Transit parts, global chrome, engine removed

**Files:**
- Create: `src/data/lines.ts`, `src/data/network.ts`, `src/lib/network.ts`, `src/lib/network.test.ts`, `src/lib/useMotionEnabled.ts`, `src/app/fonts.ts`, `messages/en/transit.json`, `messages/tr/transit.json`
- Create: `src/components/transit/` — `NetworkProvider.tsx`, `gsap.ts`, `map.ts`, `map.test.ts`, `TransitMap.tsx`, `MapOverlay.tsx`, `WorkMedia.tsx`, `ExternalLink.tsx` (if the prototype has one), `transit.css`
- Modify: `src/app/globals.css`, `src/app/[locale]/layout.tsx`, `src/app/global-not-found.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx`, `src/components/layout/LocaleSwitch.tsx`, `src/lib/content.ts`, `src/lib/proof.ts`, `src/lib/motion.ts`, `src/i18n/request.ts` (namespace list, if it has one), `package.json`, `yarn.lock`
- Modify (kept compiling, restyled later): `src/app/[locale]/page.tsx`, `src/app/[locale]/work/[slug]/page.tsx`, `src/components/work/*`, `src/components/gallery/*`, `src/components/home/*`
- Delete: `src/components/signal/`, `src/lib/signal/`, `src/data/lanes.ts`, `src/data/signal.json`, `src/lib/lane-line.ts`, `src/lib/lane-line.test.ts`, `scripts/collect-signal.mjs` and its helper and test files, `messages/*/signal.json`, `e2e/signal.spec.ts`, `src/app/NotFoundScene.tsx` (if only the engine used it), `src/components/work/ProjectScene.tsx`, `src/components/home/HomeScene.tsx`, `src/components/gallery/GalleryScene.tsx`
- Copy from `lab2`: the two clips and posters in `public/lab/clips/` (1likte web, Pale Blue Dot) into the image folder of their project under `public/images/projects/`, next to that project's images (Lonesome's clip is already there).

**Interfaces:**
- Produces `src/data/lines.ts`:
  ```ts
  export type LineId = "mobile" | "web" | "panels" | "systems" | "3d" | "games" | "tools";
  export interface LineDef { id: LineId; n: number; color: string; on: string; casing: boolean }
  export const lineDefs: LineDef[]; // in network order, n = 1..7
  ```
- Produces `src/data/network.ts`:
  ```ts
  export type Surface = "phone" | "browser" | "dashboard" | "system" | "game" | "desktop";
  export interface MediaImage { src: string; width: number; height: number }
  export interface ClipFile { src: string; poster: string; width: number; height: number }
  export interface StationDef { slug: string; surface: Surface; images: MediaImage[]; storeArt?: boolean; noScreens?: boolean; clip?: ClipFile }
  export const networkDef: Array<{ line: LineId; stations: StationDef[] }>;
  export const offNetwork: string[]; // ["1likte-landing-page-old"]
  ```
  Values are the prototype's `facts.ts` (disciplines order, work order, surface, images, storeArt, noScreens, clips).
- Produces `src/lib/network.ts` (`import "server-only"`):
  ```ts
  export interface Station { slug: string; title: string; short: string; kind: ProjectKind; status: ProjectStatus; summary: string; role: string; stack: string[]; year: string; platforms: string[]; surface: Surface; images: MediaImage[]; storeArt: boolean; noScreens: boolean; clip: (ClipFile & { label: string }) | null; href: string; links: Array<{ kind: "appStore" | "googlePlay" | "visit"; href: string }>; fallback: boolean }
  export interface Line { id: LineId; n: number; name: string; need: string; blurb: string; color: string; on: string; casing: boolean; stations: Station[]; stack: string[] }
  export interface Network { lines: Line[] }
  export async function getNetwork(locale: AppLocale): Promise<Network>;
  ```
  `href` is `/work/<slug>` (the locale prefix is added by the i18n `Link`). `fallback` is true when the Turkish page shows English text.
- Produces `src/components/transit/NetworkProvider.tsx` (client): `NetworkProvider({ network, children })`, `useNetwork(): Network`, `useStations(): StationRef[]` where `StationRef = { line: Line; station: Station; at: number; global: number }`, `findStation(network, slug): StationRef | null`.
- Produces `src/components/transit/TransitMap.tsx`, `MapOverlay.tsx`, `WorkMedia.tsx`: the prototype's components with the network from `useNetwork()` and every string from messages. `WorkMedia` takes `{ station: Station; line: Line; priority?: boolean; className?: string }` and plays a clip only when motion is allowed and the element is on screen.
- Produces messages namespace `transit`: `lines.<lineId>.name | need | blurb`, `stations.<slug>.short`, `clips.<slug>`, `map.*` (overlay title, close, station aria label with `{line}` and `{station}`, legend), `chrome.*`. Home text stays in `home.json` (Task 2), station page text in `project.json` (Task 3).
- Produces `src/lib/useMotionEnabled.ts`: the existing hook moved out of `src/components/signal/`.
- Produces theme tokens in `globals.css`: `--color-bg` paper, `--color-fg` ink, `--color-fg-2` (ink at a contrast of at least 4.5:1 on paper), `--color-accent` = ink, `color-scheme: light`, `--font-display` / `--font-body` = Roboto Flex, `--font-mono` = Martian Mono; the `.prose` variables for paper.

- [ ] **Step 1:** In `src/lib/network.test.ts` write tests named: "every line has at least one station", "every station slug has an English content file", "every content file is on a line or in offNetwork", "every image and clip file of the network exists under public", "a Turkish network marks English fallbacks and still has a title for every station", "both locales have a short label and a line name for every id". Run `yarn vitest run src/lib/network.test.ts`: they fail (module missing).
- [ ] **Step 2:** Create `lines.ts`, `network.ts`, `network.ts` (lib) and the `transit` messages (English from the prototype's `facts.ts` and component strings; Turkish as a draft that reads naturally, not word for word). Tests pass.
- [ ] **Step 3:** In `src/components/transit/map.test.ts` write "every station of the network has a coordinate in both layouts" and "no two label boxes overlap and no label box crosses a line, in both layouts and both locales" (port the prototype's geometry check: estimate a label box from character count × font size × 0.6). Port `map.ts`; labels come from `station.short`, so `map.ts` keeps geometry only. Adjust coordinates or Turkish short labels until the test passes.
- [ ] **Step 4:** Move `useMotionEnabled`, create `fonts.ts` (Roboto Flex with axes `wdth`, `opsz`; Martian Mono 400/500/700; subsets latin + latin-ext), rewrite the theme tokens, port `gsap.ts`, `TransitMap`, `MapOverlay`, `WorkMedia` and their CSS into `src/components/transit/`.
- [ ] **Step 5:** Rewrite `Header` as the Transit header for every page (name, links to `#range`/`#work`/`#ai`/`#about` on home or `/#…` elsewhere, gallery, language switch, "Map" button opening `MapOverlay`; on pages other than home a station in the overlay opens its case page; mobile menu keeps Escape and focus return). `Footer` in the new type. Wire `[locale]/layout.tsx`: fonts, `getNetwork(locale)`, `NetworkProvider`, no `SignalProvider`.
- [ ] **Step 6:** Delete the engine and commit data (list above), remove the `signal` frontmatter field and `ProjectMeta.signal`, remove the `signal` script and the packages nothing imports any more (`three`, `@react-three/fiber`, `@types/three`, `lenis`, `motion` only if unused), add `@gsap/react`. Keep `getProofFacts` minus anything that reads commits. Make home, station page, gallery and 404 compile and render on paper with the content they have today (home: the ported hero with the self-drawing map plus the existing lower sections in plain light styling; Tasks 2 and 3 replace them). Fix or delete unit tests of deleted code; update tests of kept code.
- [ ] **Step 7:** `yarn gate > gate.log 2>&1; echo EXIT=$?` → `EXIT=0`. Open `/`, `/tr`, `/work/dremly`, `/tr/gallery` and an unknown URL at 1440 and 390: paper theme, header and map overlay work with the keyboard, no console errors, no horizontal overflow, no English in the Turkish map. Commit.

### Task 2: Home page

**Files:**
- Create/replace in `src/components/home/`: `Hero.tsx`, `Range.tsx`, `Ride.tsx`, `StationList.tsx`, `StationPanel.tsx`, `ChangeCard.tsx`, `Timetable.tsx`, `AiLine.tsx`, `Legend.tsx`, `Contact.tsx`, `rideState.ts`, `home.css` (or split per section), `home.test.tsx`
- Modify: `src/app/[locale]/page.tsx`, `messages/en/home.json`, `messages/tr/home.json`, `e2e/home.spec.ts`
- Delete: the old home components this replaces (`AiSection`, `AiSteps`, `Counter`, `Experience`, `MoreWork`, `Proof`, `Reveal`, `ScrollCue`, `SelectedWork`, `TimelineSection`, `home.module.css`) once nothing imports them.

**Interfaces:**
- Consumes: `useNetwork`, `useStations`, `findStation`, `TransitMap`, `WorkMedia`, `gsap.ts`, `useMotionEnabled`, `transit` messages, `getProofFacts`, `profile` (`src/data/profile.ts`).
- Produces: section ids `range`, `work`, `ai`, `about`, `contact`; station anchors `st-<slug>`; line anchors `line-<lineId>`; `rideState.ts` exporting `rideApi.goTo(slug)` / `rideApi.goToLine(id)` (null in the list layout) and `useLastLine()`, which `MapOverlay` calls on the home page.

- [ ] **Step 1:** Rewrite `home.test.tsx`: renders the home sections with a fixture network in the list layout (motion off) and asserts: exactly one h1; seven line headings; one station heading per station of the fixture; every station has a link to `/work/<slug>`; external links carry `target="_blank"` and the hidden new-tab text; a station with a clip renders a `<video>` with `muted`, `playsInline`, a poster and an `aria-label`; a `noScreens` station renders no `<img>`.
- [ ] **Step 2:** Port the prototype's `Hero`, `Range`, `Ride`, `StationList`, `StationPanel`, `Sections` (timetable, AI, legend, contact) and their CSS onto the network and messages. Reuse the existing `home.json` keys where the wording is the same (`ai.*`, `experience.*`, `contact.*`); new keys for the rest; Turkish drafts. Experience comes from `profile`.
- [ ] **Step 3:** The four fixes from the spec: hero map at least 55% of the hero width and about 60 vh on desktop; a wide-media stage layout for compositions wider than 2:1; `ChangeCard` shown on the stage while the train is between lines; timetable thumbnails with a hairline and tinted backing.
- [ ] **Step 4:** `e2e/home.spec.ts` (desktop and mobile projects, both locales): one h1; no horizontal overflow; no page errors; the map overlay opens from the header, traps focus, closes on Escape and returns focus; choosing a station in the overlay brings that station on screen; with `reducedMotion: "reduce"` all 15 station headings are visible in the document and nothing is pinned.
- [ ] **Step 5:** `yarn gate` exits 0; `yarn e2e -g home` passes. Shoot the home page at 1440 and 390 at eight scroll positions in both locales (block `**/*.mp4` in the script), look at every frame, fix what is wrong: empty frames, collisions, text under the header, English in Turkish. Commit.

### Task 3: Station pages, gallery, 404, link previews

**Files:**
- Create: `src/components/work/StationSign.tsx`, `LineStrip.tsx`, `StationFacts.tsx`, `NextStop.tsx`, `station.css`, `src/components/work/station.test.tsx`
- Modify: `src/app/[locale]/work/[slug]/page.tsx`, `src/components/mdx/mdx-components.tsx`, `src/components/mdx/Clip.tsx` (style only), `src/components/gallery/Gallery.tsx`, `src/app/[locale]/gallery/page.tsx`, `src/app/global-not-found.tsx`, `src/app/api/og/generate/route.tsx`, `public/images/og/card.png`, `messages/*/project.json`, `messages/*/gallery.json`, `messages/*/notFound.json`, `e2e/project.spec.ts`, `e2e/gallery.spec.ts`, `e2e/routes.spec.ts`
- Delete: `src/components/work/ProjectHeader.tsx`, `ProjectHeader.test.tsx`, `ProjectNav.tsx` once replaced.

**Interfaces:**
- Consumes: `getNetwork`, `findStation`, `WorkMedia`, `TransitMap`, `lineDefs`, `useMotionEnabled`, `gsap.ts`.
- Produces: `StationSign({ meta, ref })` (server component with a small client part for the draw; `ref: StationRef | null`), `NextStop({ ref })`; `/api/og/generate?title=…&line=<lineId>` (line optional).

- [ ] **Step 1:** `station.test.tsx`: for a station in the middle of a line the sign shows the line name, the line number and the station title as the only h1, the strip lists every station of the line with the current one marked `aria-current="page"` and the others as links; `NextStop` links to the next station; at the last station of a line it shows the change text and links to the first station of the next line; at the last station of the last line it links to the first station of the first line; with `ref = null` the sign renders the title without a line and `NextStop` renders nothing.
- [ ] **Step 2:** Build the station page from the spec: sign with the self-drawing strip, facts panel, lead media through `WorkMedia`, MDX body on paper (`.prose` for a light page, `lang="en"` on fallback text, the "English only" note), `NextStop` with the train. Keep the `project-<slug>` ViewTransition on the lead media if the home page still starts it.
- [ ] **Step 3:** Gallery on paper with the new type; lightbox behaviour unchanged, its tests still pass. 404: "This station does not exist." with a static map and the way home, server HTML first.
- [ ] **Step 4:** Redraw `/api/og/generate` (paper, ink title in the display face if the route can load it, otherwise the system face; the line colour band when `line` is given) and pass `line` from the station page metadata. Regenerate `public/images/og/card.png` (1200 × 630) from a small HTML page rendered with Playwright: name, role and the map, no invented text.
- [ ] **Step 5:** e2e: a station page in both locales (one h1, sign, next stop works, no overflow, no page errors), a fallback page under `/tr` (English text marked `lang="en"`), the off-network page, the gallery, an unknown URL (404 status, way home), the old redirects in `routes.spec.ts` unchanged.
- [ ] **Step 6:** `yarn gate` exits 0; the e2e files above pass. Shoot three station pages (a phone one, a browser one, a `noScreens` one), the gallery and the 404 at 1440 and 390 in both locales; look at every frame; fix. Commit.

### Task 4: Whole-site check and documentation

**Files:**
- Modify: `e2e/a11y.spec.ts`, `e2e/helpers.ts`, `CLAUDE.md`, `README.md`, `content/README.md`, `playwright.config.ts` (only if the WebGL flags are no longer needed)

- [ ] **Step 1:** `e2e/a11y.spec.ts`: axe with no violations on home, one station page of each surface kind, the gallery and the 404, in both locales, desktop and mobile, also with reduced motion.
- [ ] **Step 2:** `yarn build`, then the whole `yarn e2e`; fix every failure at its cause.
- [ ] **Step 3:** Rewrite the design rules in `CLAUDE.md` for Transit (palette, type, motion gate, no engine, where content lives, the network data file and its test) and remove what described Living Signal; update `README.md` and `content/README.md` (how to add a project: content file, `src/data/network.ts`, a map coordinate, a short label in both locales).
- [ ] **Step 4:** `yarn gate` exits 0 and `yarn e2e` passes from a clean build. Commit.
