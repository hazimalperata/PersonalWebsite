# hazimalperata.com

Personal site of Hazim Alper Ata, a software engineer. The site is a transit map of the work: seven lines (mobile
apps, websites, panels, backend and systems, 3D, games, desktop tools), every piece of work a station, all lines
meeting at one hub. The home page is the map, a pinned ride along the lines, a timetable of every station and a
contact section. Each station has its own case-study page, and there is a gallery. English by default, Turkish under
`/tr`. Light, paper-coloured theme.

## Stack

- Next.js 16 (App Router, `src/app/[locale]/`), React 19, TypeScript
- next-intl for i18n (`en` without a prefix, `tr` under `/tr`)
- Tailwind CSS 4 for the theme tokens, plain CSS files next to the components (`tn-` prefix on the home page and the
  shared Transit parts, `st-` on station pages)
- GSAP + ScrollTrigger + DrawSVG through `src/components/transit/gsap.ts`; no smooth-scroll library, no 3D engine
- MDX case studies in `content/projects/`
- Vitest + Testing Library (unit), Playwright + axe (end to end, accessibility)
- Hosted on Vercel

## Commands

Package manager is Yarn 1.

| Command | What it does |
| --- | --- |
| `yarn dev` | Dev server on http://localhost:3000 |
| `yarn gate` | Typecheck, lint, unit tests and production build. Must pass before every commit that matters |
| `yarn e2e` | Playwright on desktop and mobile. It serves the last build, so run `yarn build` first |
| `yarn start` | Serves the last build |

Read the exit code of `yarn gate` directly. Piping it into `tail` hides a failure.

## How the network is built

- `src/data/lines.ts`: the seven lines (number, colour, the colour of text on it, casing).
- `src/data/network.ts`: which project is on which line and in what order, and how its media is shown (`surface`,
  images, `storeArt`, `noScreens`, `clip`). `src/lib/network.ts` joins it with the project files and the messages into
  the `Network` the components read (`useNetwork()`).
- `src/components/transit/map.ts`: the map geometry (a coordinate for every station and line, in a wide and a tall
  layout). `map.test.ts` fails when a station has no coordinate or two labels touch.
- `messages/<locale>/transit.json`: line names and blurbs, the short map label of each station, clip descriptions.
- `src/lib/network.test.ts` fails when a project file is on no line, a station has no content file, or a picture or
  clip file is missing.

## Adding a project

1. Content file: `content/projects/<slug>.en.mdx` (English is the source: a slug exists only when its `.en.mdx`
   exists) and `<slug>.tr.mdx` for the Turkish version. Without the Turkish file the English text is shown on `/tr`.
   Frontmatter is described in `content/README.md`.
2. `src/data/network.ts`: add `{ slug, surface, images, ... }` to the line it belongs to. `surface` is `phone`,
   `browser`, `dashboard`, `system`, `game` or `desktop`; it picks the frame. `images` are public screenshots
   (path, width, height; empty when none may be shown). `storeArt: true` when the images are store artwork that
   already shows a phone. `noScreens: true` when no screen may be shown (a labelled drawing is used instead).
   `clip: { src, poster, width, height }` for a short silent recording: portrait clips go in a phone frame, wide ones
   in a browser or window, game clips on a plain card.
3. `src/components/transit/map.ts`: add a coordinate `{ x, y, side }` for the station to the `stations` list of its
   line, in both layouts (`wide` and `tall`), at the same position in the list as in `network.ts` (the first station
   is the one nearest the hub). `side` is where the label goes: `a` above, `b` below, `r` right, `l` left. Run
   `yarn vitest run src/components/transit/map.test.ts` until no label touches another.
4. `messages/en/transit.json` and `messages/tr/transit.json`: `stations.<slug>.short` (the map label, as short as
   possible) and, when there is a clip, `clips.<slug>` (a description for people who cannot see it).
5. A new line is a bigger change: `lines.ts`, the line in both layouts of `map.ts`, and `lines.<id>` in both message
   files.

The old commit-data timeline is gone: there is no `signal` frontmatter field, no `yarn signal` script and no local
config for it.

## Link preview images

- Every page uses `/api/og/generate?title=...&line=<id>`, drawn on request (paper, a band in the line colour, the map
  with the page's line highlighted). The title has its own column and shrinks to fit it.
- The default card of the site, `public/images/og/card.png` (1200 x 630), is a static file. Regenerate it with
  `node scripts/og-card.mjs` after changing the map or the name. It needs network access once, to fetch the display
  face from Google Fonts.

## In the MDX body

Interface text around the body (labels, headings) comes from the messages files. Two components are available in the
body, both with the file's real pixel size so the page does not shift while it loads:

- `<Figure src width height alt title />`: an image with an optional caption (`title`).
- `<Clip src poster width height label title />`: a short silent MP4. It plays by itself only while it is on screen and
  motion is allowed. When the body shows the station's clip, the lead media of the page uses the stills instead.

## Messages

Every visible string lives in `messages/<locale>/<namespace>.json` (`en` and `tr`, one file per namespace). Do not
write copy in JSX. A new key goes into both locales (`src/i18n/messages.test.ts` checks it). The Turkish text is the
owner's to write.

Performance checks live in `docs/perf/README.md`. Lighthouse JSON and screenshots are local, git-ignored outputs.
