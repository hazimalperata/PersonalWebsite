import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { disposeScene } from "../logo3d/common";
import type { FrameInput, Variant, VariantFactory } from "../logo3d/types";
import type { Prim } from "./primkit";
import { screenList, STORIES, type ScreenSet, type SlotDef, type SlotKey, type StoryDef } from "./stories";
import { BEAT_LEN, buildCar, CAR_KINDS, CAR_OFFSETS, CAR_Y, INK, LIGHT, LOOP, PAPER, pathAt, PITCH, type Part, type V3 } from "./world";

/** What the React side shares with the running scene. */
export interface SceneControl {
  playing: boolean;
  /** Freeze the loop at this second (screenshots); null = run. */
  at: number | null;
  /** A held beat: jump to it, play it once and stay on its last picture; null = run the loop. */
  hold: number | null;
  /** A paper-coloured sheet over the picture: dipped to hide the jump when a beat is held (about 300 ms in all). */
  veil?: HTMLElement | null;
  /** The three place tags (home, hospital, staff). Faded from here, once per frame. */
  places: Array<HTMLElement | null>;
  /** Called when the beat on screen changes. */
  onBeat?: (beat: number) => void;
  /** Real screenshots for the screens (image URLs; several per screen when the story switches between them). */
  screens?: ScreenSet;
  /** Which screens have all their pictures loaded. */
  loaded: Record<SlotKey, boolean>;
}

/** Seconds a jump to a held beat takes: fade out, jump, fade in. */
const CUT = 0.3;
const NARROW = 560;
const CAP = 420;

function polyGeometry(parts: Part[], withColor = true): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const tmp = new Color();
  for (const p of parts) {
    for (const q of p.polys) {
      tmp.set(q.color);
      for (let i = 1; i < q.v.length - 1; i++) {
        for (const v of [q.v[0], q.v[i], q.v[i + 1]]) {
          pos.push(v[0], v[1], v[2]);
          col.push(tmp.r, tmp.g, tmp.b);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  if (withColor) g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

function segGeometry(parts: Part[]): LineSegmentsGeometry | null {
  const a: number[] = [];
  for (const p of parts) for (const s of p.segs) a.push(...s.a, ...s.b);
  if (!a.length) return null;
  const g = new LineSegmentsGeometry();
  g.setPositions(a);
  return g;
}

const VERT = /* glsl */ `
attribute float aFlat;
varying vec3 vN;
varying vec3 vC;
varying float vF;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec3 sc = vec3(length(m[0].xyz), length(m[1].xyz), length(m[2].xyz));
  vN = normalize(mat3(m) * (normal / (sc * sc)));
  vC = instanceColor;
  vF = aFlat;
  gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
}`;
const FRAG = /* glsl */ `
uniform vec3 uLight;
varying vec3 vN;
varying vec3 vC;
varying float vF;
void main() {
  vec3 base = pow(vC, vec3(1.0 / 2.2));
  float lum = max(0.0, dot(normalize(vN), uLight)) / 0.81;
  float q = floor(min(1.0, lum) * 6.0 + 0.5) / 6.0;
  float bl = dot(base, vec3(0.2126, 0.7152, 0.0722));
  vec3 lit = bl < 0.2 ? mix(base, vec3(0.357, 0.384, 0.427), q * 0.5) : mix(mix(base, vec3(0.494, 0.478, 0.439), 0.3), base, 0.3 + 0.7 * q);
  vec3 col = vF > 0.5 ? base : lit;
  gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
  #include <colorspace_fragment>
}`;

interface Pool {
  fill: InstancedMesh;
  hull: InstancedMesh;
  flat: InstancedBufferAttribute;
  n: number;
}

export function createSceneFactory(ctl: SceneControl, def: StoryDef = STORIES["movement-analysis"]): VariantFactory {
  return (ctx) => {
    const world = def.build();
    const scene = new Scene();
    scene.background = new Color(PAPER);

    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
    const resolution = new Vector2(ctx.width, ctx.height);
    const lineMats: LineMaterial[] = [];
    const lineMat = (color: string) => {
      const m = new LineMaterial({ color: new Color(color).getHex(), linewidth: 2, resolution, worldUnits: false });
      m.toneMapped = false;
      lineMats.push(m);
      return m;
    };
    const solid = (extra: Partial<ConstructorParameters<typeof MeshBasicMaterial>[0]> = {}) =>
      new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, ...extra });

    /* ---- static world ---- */
    const opaque = world.parts.filter((p) => !p.alpha);
    const shadows = world.parts.filter((p) => p.alpha);
    scene.add(new Mesh(polyGeometry(opaque), solid()));
    const shadowMesh = new Mesh(polyGeometry(shadows), solid({ transparent: true, opacity: shadows[0]?.alpha ?? 0.07, depthWrite: false, polygonOffset: false }));
    shadowMesh.renderOrder = 1;
    scene.add(shadowMesh);
    const inkMat = lineMat(INK);
    const staticEdges = segGeometry(opaque);
    if (staticEdges) {
      const l = new LineSegments2(staticEdges, inkMat);
      l.renderOrder = 5;
      scene.add(l);
    }

    /* ---- the train: two cabs and an open car, each its own group ---- */
    const carParts = { cab: buildCar("cab"), cargo: buildCar("cargo") };
    const cars = CAR_KINDS.map((k) => {
      const g = new Group();
      g.add(new Mesh(polyGeometry([carParts[k]]), solid()));
      const e = segGeometry([carParts[k]]);
      if (e) {
        const l = new LineSegments2(e, inkMat);
        l.renderOrder = 6;
        g.add(l);
      }
      scene.add(g);
      return g;
    });

    /* ---- moving primitives: instanced boxes, cylinders and spheres, each with an ink hull ---- */
    const fillMat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uLight: { value: new Vector3(...LIGHT) } }, side: DoubleSide });
    const hullMat = new MeshBasicMaterial({ color: new Color(INK), side: BackSide, toneMapped: false });
    const geos = { box: new BoxGeometry(1, 1, 1), cyl: new CylinderGeometry(0.5, 0.5, 1, 18), sph: new SphereGeometry(0.5, 16, 12) };
    const mkPool = (g: BufferGeometry): Pool => {
      const flat = new InstancedBufferAttribute(new Float32Array(CAP), 1);
      flat.setUsage(35048);
      const geo = g.clone();
      geo.setAttribute("aFlat", flat);
      const fill = new InstancedMesh(geo, fillMat, CAP);
      const hull = new InstancedMesh(g, hullMat, CAP);
      for (const m of [fill, hull]) {
        m.frustumCulled = false;
        m.instanceMatrix.setUsage(35048);
        m.count = 0;
        scene.add(m);
      }
      fill.setColorAt(0, new Color());
      fill.renderOrder = 4;
      hull.renderOrder = 3;
      return { fill, hull, flat, n: 0 };
    };
    const pools = { box: mkPool(geos.box), cyl: mkPool(geos.cyl), sph: mkPool(geos.sph) };
    const tmpC = new Color();
    const tmpM = new Matrix4();
    const tmpQ = new Quaternion();
    const tmpE = new Euler();
    const tmpP = new Vector3();
    const tmpS = new Vector3();
    let hullT = 0.04;
    const place = (pr: Prim) => {
      const pool = pools[pr.k];
      if (pool.n >= CAP) return;
      tmpE.set(pr.pitch, pr.yaw, pr.roll, "YXZ");
      tmpQ.setFromEuler(tmpE);
      tmpP.set(...pr.p);
      tmpS.set(...pr.s);
      tmpM.compose(tmpP, tmpQ, tmpS);
      pool.fill.setMatrixAt(pool.n, tmpM);
      tmpC.set(pr.c);
      pool.fill.setColorAt(pool.n, tmpC);
      pool.flat.setX(pool.n, pr.flat ? 1 : 0);
      if (pr.o) {
        tmpS.set(pr.s[0] + 2 * hullT, pr.s[1] + 2 * hullT, pr.s[2] + 2 * hullT);
        tmpM.compose(tmpP, tmpQ, tmpS);
        pool.hull.setMatrixAt(pool.n, tmpM);
      } else {
        tmpS.set(0, 0, 0);
        tmpM.compose(tmpP, tmpQ, tmpS);
        pool.hull.setMatrixAt(pool.n, tmpM);
      }
      pool.n++;
    };

    /* ---- real screenshots, when given ---- */
    const loader = new TextureLoader();
    const planeGeo = new PlaneGeometry(1, 1);
    type Slot = { key: string; sig: string; mesh: Mesh; mat: MeshBasicMaterial; texs: Array<Texture | null>; ok: boolean[]; w: number; h: number; at: number };
    const mkSlot = (d: SlotDef): Slot => {
      const center: V3 = d.frame.at(d.cx, d.cy, d.z + 0.012);
      const mat = new MeshBasicMaterial({ toneMapped: false, side: DoubleSide });
      const mesh = new Mesh(planeGeo, mat);
      mesh.position.set(...center);
      mesh.rotation.y = d.frame.yaw;
      mesh.scale.set(d.w, d.h, 1);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { key: "", sig: "", mesh, mat, texs: [], ok: [], w: d.w, h: d.h, at: -1 };
    };
    const slots = new Map<SlotKey, Slot>();
    for (const [k, d] of Object.entries(def.slots) as Array<[SlotKey, SlotDef]>) {
      const s = mkSlot(d);
      s.key = k;
      slots.set(k, s);
      ctl.loaded[k] = false;
    }
    const syncSlot = (key: SlotKey) => {
      const s = slots.get(key)!;
      const urls = screenList(ctl.screens?.[key]);
      const sig = urls.join("|");
      if (sig === s.sig) return;
      s.sig = sig;
      ctl.loaded[key] = false;
      s.mesh.visible = false;
      s.at = -1;
      for (const t of s.texs) t?.dispose();
      s.texs = urls.map(() => null);
      s.ok = urls.map(() => false);
      urls.forEach((url, i) => {
        loader.load(
          url,
          (tex) => {
            if (s.sig !== sig) {
              tex.dispose();
              return;
            }
            tex.colorSpace = SRGBColorSpace;
            const img = tex.image as { width: number; height: number };
            const ta = img.width / img.height;
            const sa = s.w / s.h;
            // cover fit: crop the longer side, never stretch
            if (ta > sa) {
              tex.repeat.set(sa / ta, 1);
              tex.offset.set((1 - sa / ta) / 2, 0);
            } else {
              tex.repeat.set(1, ta / sa);
              tex.offset.set(0, (1 - ta / sa) / 2);
            }
            s.texs[i] = tex;
            s.ok[i] = true;
            if (s.ok.every(Boolean)) ctl.loaded[key] = true;
          },
          undefined,
          () => {},
        );
      });
    };
    /** Put the picture the story asks for on the screen (once all of them have loaded). */
    const showSlot = (key: SlotKey, idx: number) => {
      const s = slots.get(key)!;
      if (!ctl.loaded[key]) return;
      const i = Math.min(Math.max(0, idx), s.texs.length - 1);
      if (i === s.at) return;
      s.at = i;
      s.mat.map = s.texs[i];
      s.mat.needsUpdate = true;
      s.mesh.visible = true;
    };

    /* ---- sizes ---- */
    let compact = ctx.width < NARROW;
    let pxPerUnit = 80;
    const fit = (w: number, h: number) => {
      resolution.set(w, h);
      const lw = Math.max(1.8, Math.min(3.2, w / 235));
      for (const m of lineMats) {
        m.linewidth = lw;
        m.resolution.set(w, h);
      }
      camera.userData.aspect = w / h;
      camera.userData.lw = lw;
      camera.userData.h = h;
      compact = w < NARROW;
    };
    fit(ctx.width, ctx.height);

    /* ---- clock ---- */
    let clock = 0;
    let lastHold: number | null = null;
    let lastBeat = -1;
    /** A jump to a held beat in progress: seconds elapsed, the loop time to land on, and whether the jump happened. */
    let cut: { t: number; to: number; done: boolean } | null = null;
    let veilOn = 0;

    const update = (f: FrameInput) => {
      if (ctl.at != null) clock = ctl.at;
      else {
        if (ctl.hold !== lastHold) {
          if (ctl.hold != null) cut = { t: 0, to: ctl.hold * BEAT_LEN, done: false };
          lastHold = ctl.hold;
        }
        if (cut) {
          // dip to paper, jump while hidden, come back
          cut.t += f.dt;
          if (!cut.done && cut.t >= CUT / 2) {
            clock = cut.to;
            cut.done = true;
          }
          const k = cut.t < CUT / 2 ? cut.t / (CUT / 2) : 1 - (cut.t - CUT / 2) / (CUT / 2);
          veilOn = Math.min(1, Math.max(0, k));
          if (cut.t >= CUT) {
            cut = null;
            veilOn = 0;
          }
        }
        if (ctl.playing && !(cut && !cut.done)) {
          clock += f.dt;
          if (ctl.hold != null) clock = Math.min(clock, def.hold[ctl.hold]);
          else clock %= LOOP;
        }
      }
      if (ctl.veil) ctl.veil.style.opacity = veilOn.toFixed(3);
      const S = def.story(clock, compact);
      const aspect = (camera.userData.aspect as number) || 1.6;
      if (S.beat !== lastBeat) {
        lastBeat = S.beat;
        ctl.onBeat?.(S.beat);
      }

      /* camera */
      const c = S.cam;
      const pit = (PITCH * Math.PI) / 180;
      const yaw = (c.yaw * Math.PI) / 180;
      camera.position.set(c.tx + Math.sin(yaw) * Math.cos(pit) * 90, c.ty + Math.sin(pit) * 90, c.tz + Math.cos(yaw) * Math.cos(pit) * 90);
      camera.lookAt(c.tx, c.ty, c.tz);
      camera.left = -c.halfH * aspect;
      camera.right = c.halfH * aspect;
      camera.top = c.halfH;
      camera.bottom = -c.halfH;
      camera.updateProjectionMatrix();
      pxPerUnit = ((camera.userData.h as number) || 450) / (2 * c.halfH);
      hullT = ((camera.userData.lw as number) || 2.5) * 0.85 / pxPerUnit;

      const which = def.shown?.(S) ?? {};
      for (const k of slots.keys()) {
        syncSlot(k);
        showSlot(k, which[k] ?? 0);
      }

      /* train */
      CAR_OFFSETS.forEach((off, i) => {
        const q = pathAt(S.trainS + off);
        cars[i].position.set(q.x, CAR_Y, q.z);
        cars[i].rotation.y = q.yaw;
      });

      /* primitives */
      for (const k of ["box", "cyl", "sph"] as const) pools[k].n = 0;
      for (const pr of def.prims(S, { phoneImage: ctl.loaded.phone, panelImage: ctl.loaded.panel, panel2Image: ctl.loaded.panel2 })) place(pr);
      for (const k of ["box", "cyl", "sph"] as const) {
        const p = pools[k];
        p.fill.count = p.n;
        p.hull.count = p.n;
        p.fill.instanceMatrix.needsUpdate = true;
        p.hull.instanceMatrix.needsUpdate = true;
        if (p.fill.instanceColor) p.fill.instanceColor.needsUpdate = true;
        p.flat.needsUpdate = true;
      }

      /* place tags */
      for (let i = 0; i < 3; i++) {
        const el = ctl.places[i];
        if (el) el.style.opacity = S.places[i].toFixed(3);
      }
    };

    return {
      scene,
      camera,
      update,
      resize: (w, h) => fit(w, h),
      dispose: () => {
        for (const s of slots.values()) for (const t of s.texs) t?.dispose();
        disposeScene(scene);
        for (const m of lineMats) m.dispose();
        for (const g of [planeGeo, ...Object.values(geos)]) g.dispose();
        fillMat.dispose();
        hullMat.dispose();
        for (const p of Object.values(pools)) {
          p.fill.dispose();
          p.hull.dispose();
        }
      },
    } satisfies Variant;
  };
}
