// Regenerates public/images/og/card.png (1200 x 630): the default link preview of the site.
// Name, role and the line map, nothing else. Run: node scripts/og-card.mjs
// The map is drawn from the same coordinate file and the same data as the site; the display face (Roboto Flex) is
// fetched from Google Fonts once, here, and embedded in the page that Playwright renders. Needs network access.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const { chromium } = require("@playwright/test");
const { LAYOUTS, place, roundedPath, wrapLabel, lineHeight } = await import(
  new URL("../src/components/transit/map.ts", import.meta.url).href
);
const { lineDefs, INK, PAPER } = await import(new URL("../src/data/lines.ts", import.meta.url).href);
const { networkDef } = await import(new URL("../src/data/network.ts", import.meta.url).href);
const { profile } = await import(new URL("../src/data/profile.ts", import.meta.url).href);

const messages = JSON.parse(readFileSync(path.join(root, "messages/en/transit.json"), "utf8"));
const MARK =
  "M0 0V114L20 100.67V13.33L0 0ZM33 79V54L67 31.33V56.33L33 79ZM57 85.33L100 114V0L80 13.33V63C80 74 68.6 81.6 57 85.33Z";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function fontFace() {
  const css = await (
    await fetch("https://fonts.googleapis.com/css2?family=Roboto+Flex:wdth,wght@100..151,100..1000&display=swap", {
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
      },
    })
  ).text();
  const url = css.match(/src: url\(([^)]+)\)/)?.[1];
  if (!url) throw new Error("no font url in the css response");
  const data = Buffer.from(await (await fetch(url)).arrayBuffer()).toString("base64");
  return `@font-face{font-family:"Roboto Flex";font-weight:100 1000;font-stretch:100% 151%;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
}

/** The wide map as one SVG: lines, stations with their short labels, line tags and the hub. */
function mapSvg() {
  const L = LAYOUTS.wide;
  const [vx, vy, vw, vh] = L.vb;
  const parts = [];
  for (const def of lineDefs) {
    const spec = L.lines[def.id];
    const group = networkDef.find((g) => g.line === def.id);
    const d = roundedPath(spec.pts, L.corner);
    if (def.casing)
      parts.push(
        `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${L.lineWidth + 3}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    parts.push(
      `<path d="${d}" fill="none" stroke="${def.color}" stroke-width="${L.lineWidth}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
    const tagLines = messages.lines[def.id].tag.split("\n");
    const tp = place(spec.tag.x, spec.tag.y, spec.tag.side, L.roundelR, tagLines.length, L.tagSize, 9);
    parts.push(
      `<circle cx="${spec.tag.x}" cy="${spec.tag.y}" r="${L.roundelR}" fill="${def.color}" stroke="${def.casing ? INK : "none"}" stroke-width="1.5"/>`,
    );
    parts.push(
      `<text x="${spec.tag.x}" y="${spec.tag.y + L.roundelR * 0.38}" text-anchor="middle" fill="${def.on}" font-size="${L.roundelR * 0.95}" class="mono b">${def.n}</text>`,
    );
    parts.push(
      `<text text-anchor="${tp.anchor}" font-size="${L.tagSize}" fill="${INK}" class="mono">${tagLines
        .map((t, i) => `<tspan x="${tp.x}" y="${tp.y + i * lineHeight(L.tagSize)}">${esc(t)}</tspan>`)
        .join("")}</text>`,
    );
    group.stations.forEach((st, i) => {
      const s = spec.stations[i];
      const lbl = wrapLabel(messages.stations[st.slug].short, s.wrap ?? L.wrap);
      const p = place(s.x, s.y, s.side, L.stationR, lbl.length, L.fontSize, 9);
      parts.push(`<circle cx="${s.x}" cy="${s.y}" r="${L.stationR}" fill="#fff" stroke="${INK}" stroke-width="4"/>`);
      parts.push(
        `<text text-anchor="${p.anchor}" font-size="${L.fontSize}" fill="${INK}" class="lbl">${lbl
          .map((t, k) => `<tspan x="${p.x}" y="${p.y + k * lineHeight(L.fontSize)}">${esc(t)}</tspan>`)
          .join("")}</text>`,
      );
    });
  }
  const h = L.hub;
  parts.push(
    `<rect x="${h.x - h.w / 2}" y="${h.y - h.h / 2}" width="${h.w}" height="${h.h}" rx="${h.h / 2}" fill="#fff" stroke="${INK}" stroke-width="5"/>`,
  );
  parts.push(
    `<text x="${h.x}" y="${h.y + L.hubFont * 0.36}" text-anchor="middle" font-size="${L.hubFont}" fill="${INK}" class="hub">${esc(messages.map.hub)}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="660" height="${Math.round((660 * vh) / vw)}">${parts.join("")}</svg>`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${await fontFace()}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:${PAPER};color:${INK};font-family:"Roboto Flex",sans-serif;position:relative;overflow:hidden}
.band{position:absolute;left:0;right:0;top:0;height:14px;display:flex}
.band i{flex:1}
.mark{position:absolute;left:64px;top:56px;width:62px;height:62px}
.name{position:absolute;left:60px;top:300px;font-size:72px;font-weight:800;font-stretch:112%;letter-spacing:-0.035em;line-height:.95;width:520px}
.role{position:absolute;left:64px;top:458px;font-size:30px;font-weight:500;color:#5A5F66}
.site{position:absolute;left:64px;top:540px;font-family:"Roboto Flex",sans-serif;font-size:22px;letter-spacing:.02em;color:${INK}}
.map{position:absolute;right:28px;top:96px}
.lbl{font-weight:600;stroke:${PAPER};stroke-width:5px;paint-order:stroke;stroke-linejoin:round}
.mono{font-weight:500;letter-spacing:.07em;font-family:ui-monospace,Consolas,monospace}
.b{font-weight:700}
.hub{font-weight:700;font-stretch:112%;letter-spacing:.04em}
</style></head><body>
<div class="band">${lineDefs.map((l) => `<i style="background:${l.color}"></i>`).join("")}</div>
<svg class="mark" viewBox="-14 -7 128 128"><path fill="${INK}" d="${MARK}"/></svg>
<div class="name">${esc(profile.name)}</div>
<div class="role">${esc(profile.role.en)}</div>
<div class="site">hazimalperata.com</div>
<div class="map">${mapSvg()}</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const out = path.join(root, "public/images/og/card.png");
writeFileSync(out, await page.screenshot({ type: "png" }));
await browser.close();
console.log("wrote", out);
