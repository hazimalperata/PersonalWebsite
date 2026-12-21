import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { INK, PAPER, lineDefs } from "@/data/lines";
import { MARK_PATH, MARK_VIEWBOX } from "@/data/mark";
import { profile } from "@/data/profile";
import { LAYOUTS, roundedPath } from "@/components/transit/map";
import { siteName } from "@/lib/site";

export const runtime = "nodejs";

// The route does not fetch anything: no remote fonts, no remote images. The display face of the site (Roboto Flex, a
// static bold instance with latin and latin-ext, OFL, see assets/RobotoFlex-OFL.txt) is read from disk once.
const font = await readFile(path.join(process.cwd(), "assets", "RobotoFlex-Bold.ttf"));
const WIDTH = 1200;
const HEIGHT = 630;

/** The network map, stations as dots and no labels: the line of the page (if any) in full colour, the rest faint. */
function MiniMap({ only }: { only: string | null }) {
  const L = LAYOUTS.wide;
  const [vx, vy, vw, vh] = L.vb;
  const w = 460;
  const h = Math.round((w * vh) / vw);
  return (
    <svg width={w} height={h} viewBox={`${vx} ${vy} ${vw} ${vh}`} xmlns="http://www.w3.org/2000/svg">
      {lineDefs.map((def) => {
        const spec = L.lines[def.id];
        if (!spec) return null;
        const live = only === null || only === def.id;
        const d = roundedPath(spec.pts, L.corner);
        return (
          <g key={def.id} opacity={live ? 1 : 0.2}>
            {def.casing ? (
              <path
                d={d}
                fill="none"
                stroke={INK}
                strokeWidth={L.lineWidth + 4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            <path
              d={d}
              fill="none"
              stroke={def.color}
              strokeWidth={L.lineWidth + 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {spec.stations.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={L.stationR + 1} fill="#fff" stroke={INK} strokeWidth={5} />
            ))}
          </g>
        );
      })}
      <rect
        x={L.hub.x - L.hub.w / 2}
        y={L.hub.y - L.hub.h / 2}
        width={L.hub.w}
        height={L.hub.h}
        rx={L.hub.h / 2}
        fill="#fff"
        stroke={INK}
        strokeWidth={7}
      />
    </svg>
  );
}

const TITLE_W = 480; // the title has its own column; the map starts well to the right of it
const TITLE_H = 300;

/**
 * Largest size at which the title fits its column: the longest word on one line and no more lines than the height
 * allows. Glyph width is estimated (0.52 em with the tight tracking), which errs on the wide side.
 */
function titleSize(title: string): number {
  for (const size of [76, 68, 60, 52, 46, 40, 34]) {
    const perLine = Math.max(1, Math.floor(TITLE_W / (size * 0.52)));
    const words = title.split(/\s+/);
    if (words.some((w) => w.length > perLine)) continue;
    let lines = 1;
    let used = 0;
    for (const w of words) {
      const add = used === 0 ? w.length : w.length + 1;
      if (used + add > perLine) {
        lines += 1;
        used = w.length;
      } else used += add;
    }
    if (lines * size * 1.04 <= TITLE_H) return size;
  }
  return 34;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const title = (params.get("title") || "Portfolio").slice(0, 120);
  const def = lineDefs.find((l) => l.id === params.get("line"));
  const band = def?.color ?? INK;
  const size = titleSize(title);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: PAPER,
        color: INK,
        fontFamily: "Roboto Flex",
      }}
    >
      <div style={{ display: "flex", height: 28, background: band }} />
      <div style={{ display: "flex", flex: 1, padding: "44px 64px 48px 64px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: TITLE_W, flex: "none" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <svg width={56} height={56} viewBox={MARK_VIEWBOX} xmlns="http://www.w3.org/2000/svg">
              <path fill={INK} d={MARK_PATH} />
            </svg>
            <div
              style={{
                display: "flex",
                marginTop: 48,
                fontSize: size,
                lineHeight: 1.04,
                letterSpacing: "-0.04em",
                fontWeight: 700,
                overflow: "hidden",
                maxHeight: TITLE_H,
              }}
            >
              {title}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>{siteName}</div>
            <div style={{ display: "flex", marginTop: 6, fontSize: 24, color: "#5A5F66" }}>{profile.role.en}</div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
          <MiniMap only={def?.id ?? null} />
        </div>
      </div>
    </div>,
    { width: WIDTH, height: HEIGHT, fonts: [{ name: "Roboto Flex", data: font, weight: 700, style: "normal" }] },
  );
}
