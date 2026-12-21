import { useId } from "react";
import { primPart } from "./primkit";
import { screenList, STORIES, type ScreenSet, type SlotDef, type SlotKey } from "./stories";
import type { SceneId } from "@/data/network";
import { basis, buildCar, CAR_KINDS, CAR_OFFSETS, CAR_Y, INK, pathAt, project, transformPart, type Cam, type Part, type V3 } from "./world";

export const FB_W = 1600;
export const FB_H = 1000;
const ASPECT = FB_W / FB_H;

type Item =
  | { kind: "poly"; key: string; points: string; fill: string; stroke: string; sw: number }
  | { kind: "image"; key: string; slot: SlotKey; matrix: string; w: number; h: number; clip: string };

const fmt = (n: number) => n.toFixed(1);
const cache = new Map<string, Item[]>();

function compose(id: SceneId, has: Set<SlotKey>): Item[] {
  const def = STORIES[id];
  const WIDE: Cam = def.wide;
  const world = def.build();
  const B = basis(WIDE.yaw);
  const facing = B.f;
  const S = def.poster();
  const parts: Part[] = [...world.parts];
  CAR_OFFSETS.forEach((off, i) => {
    const q = pathAt(S.trainS + off);
    const car = transformPart(buildCar(CAR_KINDS[i]), [q.x, CAR_Y, q.z], q.yaw);
    parts.push({ ...car, key: [q.x, CAR_Y, q.z] });
  });
  def.prims(S, { phoneImage: has.has("phone"), panelImage: has.has("panel"), panel2Image: has.has("panel2") }).forEach((p, i) => parts.push(primPart(p, i, B)));

  const dep = (p: V3) => Math.round(project(p, WIDE, ASPECT).depth * 50) / 50;
  const ordered = parts
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.layer - b.p.layer || (a.p.layer < 3 ? a.i - b.i : dep(b.p.key) - dep(a.p.key) || a.i - b.i))
    .map((o) => o.p);

  const items: Item[] = [];
  const sp = (v: V3) => {
    const q = project(v, WIDE, ASPECT);
    return [q.x * FB_W, q.y * FB_H] as const;
  };
  const pts = (v: V3[]) => v.map((p) => sp(p)).map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(" ");
  const image = (slot: SlotKey, d: SlotDef) => {
    const { frame: fr, cx, cy, w, h } = d;
    const z = d.z + 0.01;
    const tl = sp(fr.at(cx - w / 2, cy + h / 2, z));
    const tr = sp(fr.at(cx + w / 2, cy + h / 2, z));
    const bl = sp(fr.at(cx - w / 2, cy - h / 2, z));
    const m = [(tr[0] - tl[0]) / w, (tr[1] - tl[1]) / w, (bl[0] - tl[0]) / h, (bl[1] - tl[1]) / h, tl[0], tl[1]].map((n) => n.toFixed(3)).join(" ");
    items.push({ kind: "image", key: `img-${slot}`, slot, matrix: m, w, h, clip: `s3-clip-${slot}` });
  };

  for (const p of ordered) {
    const ps = p.polys
      .filter((q) => q.n[0] * facing[0] + q.n[1] * facing[1] + q.n[2] * facing[2] < 0.0001)
      .map((q) => ({ q, d: dep([q.v.reduce((a, v) => a + v[0], 0) / q.v.length, q.v.reduce((a, v) => a + v[1], 0) / q.v.length, q.v.reduce((a, v) => a + v[2], 0) / q.v.length]) }))
      .sort((a, b) => (a.q.o ?? 0) - (b.q.o ?? 0) || b.d - a.d);
    ps.forEach(({ q }, i) => {
      items.push({ kind: "poly", key: `${p.id}-${items.length}-${i}`, points: pts(q.v), fill: q.color, stroke: q.edge ? INK : q.color, sw: q.edge ? 2.6 : 0.9 });
    });
    for (const [k, d] of Object.entries(def.slots) as Array<[SlotKey, SlotDef]>) if (p.id === d.part && has.has(k)) image(k, d);
  }
  return items;
}

/** Flat SVG of the scene: the same polygons the 3D scene is built from, painted back to front. */
export function Fallback({ story = "movement-analysis", screens }: { story?: SceneId; screens?: ScreenSet }) {
  // the flat picture is the story at its end: the picture each screen shows then
  const def = STORIES[story];
  const at = def.shown?.(def.poster()) ?? {};
  const urls: Partial<Record<SlotKey, string>> = {};
  for (const k of Object.keys(def.slots) as SlotKey[]) {
    const list = screenList(screens?.[k]);
    if (list.length) urls[k] = list[Math.min(at[k] ?? 0, list.length - 1)];
  }
  const k = `${story}-${(Object.keys(urls) as SlotKey[]).sort().join(",")}`;
  let items = cache.get(k);
  if (!items) {
    items = compose(story, new Set(Object.keys(urls) as SlotKey[]));
    cache.set(k, items);
  }
  const uid = useId().replace(/:/g, "");
  return (
    <svg className="s3-fb" viewBox={`0 0 ${FB_W} ${FB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        {items.map((it) =>
          it.kind === "image" ? (
            <clipPath key={it.clip} id={`${uid}-${it.clip}`}>
              <rect x="0" y="0" width={it.w} height={it.h} />
            </clipPath>
          ) : null,
        )}
      </defs>
      <g strokeLinejoin="round" strokeLinecap="round">
        {items.map((it) =>
          it.kind === "poly" ? (
            <polygon key={it.key} points={it.points} fill={it.fill} stroke={it.stroke} strokeWidth={it.sw} />
          ) : (
            <g key={it.key} transform={`matrix(${it.matrix})`} clipPath={`url(#${uid}-${it.clip})`}>
              <image href={urls[it.slot]} x="0" y="0" width={it.w} height={it.h} preserveAspectRatio="xMidYMid slice" />
            </g>
          ),
        )}
      </g>
    </svg>
  );
}
