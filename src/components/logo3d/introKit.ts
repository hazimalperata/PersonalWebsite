import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  type BufferGeometry,
  type Texture,
} from "three";
import { buildMarkGeometry } from "./markShape";
import { disposeScene } from "./common";
import { backdrop, bendNormals, layoutMark, markMask, MASK_SIZE, studioEnv, type Backdrop, type Layout, type LayoutOptions, type StudioOptions } from "./stage";
import { addIntroLight, type IntroLight } from "./introLight";
import { assemble, seg, ss, type Intro, type IntroId, type IntroState } from "./intros";
import { Spring } from "./motion";
import type { FrameInput, Variant, VariantContext } from "./types";

export const INTRO_FOV = 22;
export const INTRO_DIST = 700;
export const INTRO_PX = 2.6;
const LAYOUT = { hL: 0.56, xL: 0.285, yL: -0.01, hP: 0.2, yP: 0.33 };

export type Look = "ceramic" | "pearl";

export interface Kit {
  intro: Intro;
  paper: boolean;
  scene: Scene;
  camera: PerspectiveCamera;
  wall: Backdrop;
  rig: Group;
  meshes: Mesh[];
  mats: MeshPhysicalMaterial[];
  lights: IntroLight[];
  geometries: BufferGeometry[];
  env: Texture;
  /** Current layout (mark position and scale in the scene). */
  layout(): Layout;
  /** Mark centre on the wall, for light that sits on the wall. */
  y(): number;
}

export interface Extras {
  update(st: IntroState, k: Kit, f: FrameInput): void;
  resize?(w: number, h: number): void;
  dispose(): void;
}

export interface KitOptions {
  id: IntroId;
  look: Look;
  /** How the material shows its reveal: not at all, darkened ahead of the edge, or transparent ahead of it. */
  reveal: "none" | "dark" | "alpha";
  revDir?: [number, number];
  bandDir?: [number, number];
  revSoft?: number;
  /** The wall is drawn first and never hides anything: pieces may travel from far behind it (Assemble). */
  wallBehind?: boolean;
  /** Far plane of the camera (default 3000). */
  far?: number;
  /** Mark position and size as a function of the canvas size (the site's contact section); default: the centred layout. */
  layout?: (w: number, h: number) => LayoutOptions;
  /** Variant-specific additions (halos, lines). Built once the pieces exist. */
  extras?: (k: Kit, ctx: VariantContext) => Extras;
}

const studio = (look: Look, paper: boolean): StudioOptions =>
  look === "ceramic"
    ? {
        top: paper ? "#6b7078" : "#161c25",
        horizon: paper ? "#2c2e33" : "#0e1217",
        bottom: paper ? "#222428" : "#06080b",
        boxes: [
          { p: [-0.55, 0.62, 0.6], size: [1.2, 0.95], i: 6, nest: 5 },
          { p: [0.95, 0.1, 0.3], size: [0.09, 1.7], i: 12 },
          { p: [-1.0, -0.05, 0.1], size: [0.07, 1.6], i: 9 },
          { p: [0.15, 1.0, 0.1], size: [1.8, 0.45], i: paper ? 5 : 6, nest: 3 },
          { p: [0.3, -0.05, 0.95], size: [1.6, 1.1], i: paper ? 2.2 : 0.9, nest: 6 },
          { p: [0.4, -0.7, 0.6], size: [1.4, 0.5], i: paper ? 1.8 : 2.4, nest: 2 },
        ],
      }
    : {
        top: paper ? "#8c929b" : "#1a212b",
        horizon: paper ? "#50545b" : "#10141a",
        bottom: paper ? "#383a3f" : "#07090c",
        boxes: [
          { p: [-0.6, 0.6, 0.6], size: [1.2, 0.95], i: paper ? 6 : 7, nest: 5 },
          { p: [0.95, 0.15, 0.3], size: [0.1, 1.6], i: paper ? 10 : 12 },
          { p: [-1.0, -0.1, 0.1], size: [0.08, 1.5], i: paper ? 8 : 9 },
          { p: [0.2, 1.0, 0.1], size: [1.8, 0.5], i: paper ? 5 : 6, nest: 3 },
          { p: [0.25, -0.05, 0.95], size: [1.7, 1.2], i: 3.4, nest: 6 },
          { p: [0.6, -0.55, 0.7], size: [1.3, 0.45], i: paper ? 2.6 : 3.4, nest: 2 },
        ],
      };

/**
 * The scene all five intros share: studio, three gloss or pearl pieces, key light, a wall that can be dimmed, lit from
 * behind and that carries the shadow. `update` plays the intro timeline at the frame's intro time and, once it has
 * finished, lets the pointer tilt the mark a few degrees with weight.
 */
export function createIntroVariant(ctx: VariantContext, o: KitOptions): Variant {
  const intro = assemble;
  const paper = ctx.ground === "paper";
  const ceramic = o.look === "ceramic";
  ctx.renderer.toneMapping = ceramic ? AgXToneMapping : ACESFilmicToneMapping;
  ctx.renderer.toneMappingExposure = ceramic ? (paper ? 1.05 : 1.1) : paper ? 1.0 : 1.1;

  const scene = new Scene();
  scene.background = new Color(paper ? "#F7F5EF" : "#111418");
  const env = studioEnv(ctx.renderer, studio(o.look, paper));
  scene.environment = env;
  const camera = new PerspectiveCamera(INTRO_FOV, ctx.width / ctx.height, 100, o.far ?? 3000);
  camera.position.set(0, 0, INTRO_DIST);

  const geo = buildMarkGeometry({ depth: ceramic ? 24 : 24, bevel: ceramic ? 2.8 : 3, bevelSegments: 10, curveSegments: 40, crease: Math.PI / 3 });
  [geo.merged, ...geo.pieces].forEach((g) => bendNormals(g, ceramic ? 0.5 : 0.4));
  const rig = new Group();
  const mats: MeshPhysicalMaterial[] = [];
  const lights: IntroLight[] = [];
  const meshes = geo.pieces.map((g, i) => {
    const mat = ceramic
      ? new MeshPhysicalMaterial({
          color: new Color(paper ? "#0f1216" : "#f4f1ea"),
          metalness: 0,
          roughness: paper ? 0.2 : 0.22,
          clearcoat: 1,
          clearcoatRoughness: 0.04,
        })
      : new MeshPhysicalMaterial({
          color: new Color(paper ? "#aeb2c0" : "#6f7587"),
          metalness: 1,
          roughness: paper ? 0.26 : 0.22,
          iridescence: paper ? 0.9 : 0.9,
          iridescenceIOR: paper ? 1.7 : 1.9,
          iridescenceThicknessRange: [200 + 70 * i, 760 + 60 * i],
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          sheen: paper ? 0.6 : 0,
          sheenColor: new Color("#ffffff"),
          sheenRoughness: 0.4,
        });
    const l = addIntroLight(mat);
    if (o.bandDir) l.bandDir.set(o.bandDir[0], o.bandDir[1]).normalize();
    if (o.revDir) l.revDir.set(o.revDir[0], o.revDir[1]).normalize();
    l.revSoft.value = o.revSoft ?? 8;
    l.revDark.value = o.reveal === "dark" ? 1 : 0;
    l.revAlpha.value = o.reveal === "alpha" ? 1 : 0;
    if (o.reveal === "alpha") mat.transparent = true;
    mats.push(mat);
    lights.push(l);
    const m = new Mesh(g, mat);
    rig.add(m);
    return m;
  });
  scene.add(rig);

  const keyBase = ceramic ? (paper ? 1.8 : 2.2) : paper ? 1.8 : 2.4;
  const key = new DirectionalLight(0xffffff, keyBase);
  key.position.set(-300, 380, 520);
  scene.add(key);

  const mask = markMask({ px: INTRO_PX, fill: { alpha: 1, blur: 30 } });
  const poolBase = paper ? 0.9 : 0.95;
  const shadowBase = paper ? 0.4 : 0.6;
  const wall = backdrop({
    ground: ctx.ground,
    fov: INTRO_FOV,
    dist: INTRO_DIST,
    z: ceramic ? -90 : -80,
    mask,
    maskRange: MASK_SIZE / INTRO_PX,
    uniforms: {
      uShadowOff: { value: new Vector2(0.06, -0.07) },
      uShadowK: { value: shadowBase },
      uDim: { value: 1 },
      uSqx: { value: 1 },
      uBack: { value: 0 },
    },
    decl: `uniform vec2 uShadowOff; uniform float uShadowK; uniform float uDim; uniform float uSqx; uniform float uBack;`,
    body: `
      col *= uDim;
      vec2 sq = vW - (uMark + uShadowOff * uRange * uS);
      sq.x /= max(uSqx, 0.05);
      float sh = texture2D(uMask, sq / (uRange * uS) + 0.5).r;
      if (uPaper > 0.5) col *= 1.0 - sh * uShadowK * vec3(0.74, 0.77, 0.88);
      else col *= 1.0 - sh * uShadowK;
      vec2 bd = (vW - uMark) / (uR / 1.25);
      float bl = 1.0 - smoothstep(0.1, 0.62, length(bd * vec2(0.9, 1.0)));
      col = mix(col, vec3(1.0, 0.99, 0.97), clamp(bl * uBack, 0.0, 0.98));`,
    poolStrength: poolBase,
  });
  if (o.wallBehind) {
    const wm = wall.mesh.material as ShaderMaterial;
    wm.depthTest = false;
    wm.depthWrite = false;
    wall.mesh.renderOrder = -10;
  }
  scene.add(wall.mesh);
  wall.uniforms.uPoolK.value = poolBase;

  let L: Layout = layoutMark(camera, ctx.width, ctx.height, INTRO_FOV, INTRO_DIST, o.layout?.(ctx.width, ctx.height) ?? LAYOUT);
  let yNow = L.y;
  const kit: Kit = { intro, paper, scene, camera, wall, rig, meshes, mats, lights, geometries: [...geo.pieces, geo.merged], env, layout: () => L, y: () => yNow };
  const extras = o.extras?.(kit, ctx);
  extras?.resize?.(ctx.width, ctx.height);

  const sx = new Spring(0, 30, 6.5);
  const sy = new Spring(0, 30, 6.5);
  // scroll drift is relative to where the section stood when the scene started, so a resting mark never slides by itself
  let scroll0: number | null = null;

  const update = (f: FrameInput) => {
    const st = intro.state(f.it);
    if (scroll0 === null) scroll0 = f.scroll;
    // after the intro: a quiet weighted tilt, the highlight moves with it
    const live = ss(seg(f.it, intro.duration, intro.duration + 0.9));
    const tx = sx.step(f.px * live, f.dt);
    const ty = sy.step(f.py * live, f.dt);
    const yaw = st.yaw + tx * 0.13;
    const pitch = st.pitch - ty * 0.07;
    rig.rotation.set(pitch, yaw, 0);
    rig.scale.setScalar(L.s);
    yNow = L.y + (f.scroll - scroll0) * 0.1 * L.visH * live;
    rig.position.set(L.x, yNow, st.rigZ * L.s);
    meshes.forEach((m, i) => {
      const p = st.pieces[i];
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(p.rx, p.ry, p.rz);
      const l = lights[i];
      l.bandPos.value = st.bandPos;
      l.bandW.value = st.bandW;
      l.bandAmt.value = st.bandAmt;
      l.bandGain.value = st.bandGain;
      l.revPos.value = st.revPos[i];
      l.revFloor.value = st.revFloor;
      l.edge.value = st.edge[i];
      l.rim.value = st.rim;
      if (o.look === "pearl") {
        // the film shifts a little with the tilt, so the highlight and the pearl colour move together
        mats[i].iridescenceThicknessRange[0] = 200 + 70 * i + 90 * tx;
        mats[i].iridescenceThicknessRange[1] = 760 + 60 * i + 140 * tx;
      }
    });
    scene.environmentIntensity = st.env;
    scene.environmentRotation.y = 0.35 * tx;
    key.intensity = keyBase * st.key;

    wall.place(L.x, yNow, L.s);
    const u = wall.uniforms;
    u.uDim.value = st.dim;
    u.uPoolK.value = poolBase * st.pool;
    u.uShadowK.value = shadowBase * st.shadow;
    (u.uShadowOff.value as Vector2).set((0.06 - yaw * 0.05) * st.shadowOff, -0.07 * st.shadowOff);
    u.uSqx.value = st.sqx;
    u.uBack.value = st.back;
    extras?.update(st, kit, f);
  };

  return {
    scene,
    camera,
    update,
    resize: (w, h) => {
      L = layoutMark(camera, w, h, INTRO_FOV, INTRO_DIST, o.layout?.(w, h) ?? LAYOUT);
      extras?.resize?.(w, h);
    },
    dispose: () => {
      extras?.dispose();
      disposeScene(scene);
      mask.dispose();
      env.dispose();
      wall.mesh.geometry.dispose();
      kit.geometries.forEach((g) => g.dispose());
    },
  } satisfies Variant;
}

