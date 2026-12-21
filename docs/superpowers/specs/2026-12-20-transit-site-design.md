# Transit: the whole site in the metro-map design

Date: 2026-12-20. Owner decision: "Transit" (direction 7 of the 2026-12 design lab) replaces "Living Signal" on the whole
site. The working prototype of the home page is on branch `lab2` (tag `design-lab-2026-12-20`): `src/lab/d7/`, content in
`src/lab/facts.ts`, design brief in `docs/design-lab/2026-12/briefs/7-transit.md` and `common.md` on that branch.

## Why

The owner's words: Living Signal "does not look professional"; he does not only build mobile apps; the commit count does
not matter to visitors. The site has to say one thing: **he does very varied work and can answer any kind of digital
product need**, and say it with bold, plentiful, professional motion. Transit says it with a metro map: every discipline
is a line, every piece of work a station, all lines meet at one hub (him).

## Goals

- The home page is the Transit prototype, rebuilt on the site's real content sources, in English and Turkish.
- Every other page speaks the same language: case pages are "station pages", the gallery and the 404 use the same paper,
  type, line colours and motion.
- Everything that works today keeps working: both locales and all current URLs (redirects included), the reduced-motion
  path, skip link and visible focus, link previews, sitemap, robots, analytics, unit tests, e2e and axe checks.
- The particle engine and the commit data leave the site.

## Non-goals

- No new projects, no rewritten project copy, no change to project statuses.
- No new clips in this work (a separate track records them; the design must show a clip wherever one exists).
- No push and no merge to `master`. The owner looks at it locally first.

## Anti-goals (these make it a failure even if it works)

- A template look, timid motion, or empty frames where media should be.
- Invented content: numbers, features, screenshots, client names. Never "NDA", never GPA.
- Internal or technical text shown to visitors (versions, library names outside stack rows and the AI section, metrics).
- English left inside the Turkish pages, or labels colliding on the map in either language.

## Approaches considered

1. **Port the prototype into the site's structure, fed by the site's content layer (chosen).** One network model built on
   the server from `content/projects` + a small structural data file + messages, passed to client components. The
   prototype's map, ride and sections move into `src/components/transit/` and `src/components/home/`. Keeps one source of
   truth for project text and makes Turkish possible.
2. Keep `src/lab/facts.ts` as the home page's content and mount the prototype as is. Fastest, but English only, a second
   copy of every project's text, and the case pages would not share anything with it. Rejected.
3. Rebuild from the brief without the prototype code. The owner approved this exact prototype's motion; rewriting risks
   drifting from it. Rejected.

## Design

### Palette, type

- Paper `#F7F5EF`, ink `#111418`. Line colours: mobile `#E4002B`, web `#0057B8`, panels `#00843D`, systems `#F47B00`,
  3d `#6D2077`, games `#F2C200`, tools `#008C95`. Text on a line colour uses that line's `on` colour (white, or ink for
  systems, games, tools). Colours below 3:1 on paper get a 1 px ink casing.
- Type: Roboto Flex (variable: wdth, opsz, wght) for display and body, Martian Mono for codes and small labels. Both free,
  both cover latin-ext. Sora and IBM Plex Mono are removed.
- Light theme only. `color-scheme: light`.

### Content model

- `src/data/lines.ts`: the seven lines, in order, with number, colour, `on`, casing.
- `src/data/network.ts`: structure that is not prose: which slugs sit on which line and in what order, and per slug the
  surface (`phone | browser | dashboard | system | game | desktop`), media with pixel sizes, `storeArt`, `noScreens`, and
  the clip file. Values come from `src/lab/facts.ts` on `lab2`.
- Project prose (title, summary, role, status, kind, year, platforms, stack, links) keeps coming from
  `content/projects/<slug>.<locale>.mdx` through `getProjects(locale)`. Nothing is copied into a second place.
- Line names, line blurbs, short station labels for the map, clip descriptions and all interface text live in
  `messages/<locale>/`.
- `src/lib/network.ts` (server only) merges the three into one serialisable `Network` for a locale. The root layout
  builds it once and gives it to a client `NetworkProvider`; header, map overlay, home and case pages read it.
- `1likte-landing-page-old` is on no line (it is the retired version of a station). Its page renders without a line.

### Home page

Same sections, order and motion as the prototype: hero with the self-drawing map, the pinned ride (desktop with motion) or
the line-by-line station list (phones, touch, reduced motion, server render), next-stop strip, map overlay, "All stations"
timetable, "How the line runs" (AI), "The legend" (capabilities and experience), contact. Section anchors stay `#work`,
`#ai`, `#about`, `#contact`; the ride section is `#range`.

Fixes to the prototype's known weaknesses, part of this work:

- The hero map is the hero: on desktop it takes at least 55% of the hero's width and about 60 vh.
- Wide compositions (1likte Mobile) get a stage layout where the media spans the stage width, so it is not a thin strip.
- While the train returns through the hub to the next line, the stage shows a "change here" card for the next line (its
  number, name and blurb, in its colour) instead of the previous line's last station.
- Timetable thumbnails of light websites get a hairline and a tinted backing so they read on paper.

Small true facts (apps in the stores, CTO since, shipping since) come from `getProofFacts`, not from typed-in numbers.

### Station pages (`/work/<slug>`)

- A station sign opens the page: the line colour band, the roundel with the line number, the line name, the station name
  as the only h1, and a strip of the whole line with every station on it (the current one marked, the others are links).
  The strip draws itself on load; the station dot arrives with it.
- Facts panel (kind, year, platforms, role, status, stack, store and live links) and the lead media in the frame that
  fits its surface, the same frames as the home page. A clip plays there when the project has one.
- The MDX body on paper, readable width.
- The page ends with "Next stop": the next station on the line with a short line and a train that runs to it. At a
  terminus it says "Change here" and offers the first station of the next line. The previous station is a smaller link.
- The commit line and the per-lane particle timeline are gone.

### Gallery and 404

- Gallery: paper, the same header and type; images grouped as today, lightbox unchanged in behaviour.
- 404: "This station does not exist." with the map and a way home; plain server HTML first, motion only enhances.

### Header, footer, link previews

- One header on every page: name, section links, gallery, language switch, the "Map" button. The map overlay is available
  everywhere; on pages other than the home page a station opens its case page.
- Footer text stays exactly "© 2026 Hazim Alper Ata".
- `/api/og/generate` and `public/images/og/card.png` are redrawn in the Transit look (paper, ink, a piece of the map).

### Motion rules

- One gate: `useMotionEnabled()` (moves to `src/lib/useMotionEnabled.ts`). Layout queries (wide, fine pointer) are not
  motion gates and may use `matchMedia`.
- GSAP with ScrollTrigger and DrawSVG; no Lenis, no second animation loop. DOM animates `transform` and `opacity` only
  (SVG stroke drawing and the map's camera transform are the documented exceptions). Nothing scales from zero; determinate
  fills never overshoot. Infinite motion only where it is the picture itself (hero trains), paused off screen.
- Reduced motion: everything is visible and usable, no pin, no train, zero page errors.

### Accessibility

- One h1 per page, skip link, visible focus (2 px ink outline, 3 px offset), dialog focus trap and return on the overlay.
- External links: `target="_blank" rel="noopener noreferrer"` plus the hidden `a11y.externalLink` text.
- Decorative SVG is `aria-hidden`; the map as navigation has labelled links ("Mobile apps line, station Dremly").
- Text contrast at least 4.5:1, including on line colours.

### Turkish

Existing Turkish project text is used as is. New interface text gets a Turkish draft; the owner reviews it before the site
goes live. A list of every new Turkish string is handed to him.

## What leaves the repository

`src/components/signal/`, `src/lib/signal/`, `src/data/lanes.ts`, `src/data/signal.json`, `src/lib/lane-line.ts`,
`scripts/collect-signal.mjs` and its helpers and tests, the `signal` script, `messages/*/signal.json`,
`e2e/signal.spec.ts`, the `signal` frontmatter field, and the packages only they used (`three`, `@react-three/fiber`,
`@types/three`, `lenis` if nothing else imports it).

## Left to the builders

Exact markup and class names, how the prototype files are split or merged, test selectors, and the copy of small labels
(English follows the prototype; Turkish is a draft).

## How it is verified

`yarn gate` (typecheck, lint, test, build) exits 0, then `yarn e2e` (desktop and mobile, axe on home, a station page and
the gallery in both locales). A real-browser pass over home, two station pages, gallery and 404 at 1440 and 390 in both
locales: one h1, no horizontal overflow, no console errors, clips play, labels do not collide on the map.
