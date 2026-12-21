import {
  BackSide,
  CanvasTexture,
  Color,
  DoubleSide,
  LinearFilter,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector2,
  type IUniform,
  type WebGLRenderer,
  type BufferGeometry,
  MeshBasicMaterial,
} from "three";
import { MARK_HEIGHT, MARK_PATH, MARK_WIDTH } from "./markShape";
import { byAspect, lerp } from "./common";
import { groundColor } from "./common";
import type { Ground } from "./palette";

/* ------------------------------------------------------------------------------------------------------------------
 * A tiny procedural photo studio. Soft boxes are emissive planes (values above 1 are kept: PMREM renders into a
 * half-float target), the room around them is a vertical gradient. Rendered once through PMREM, used as scene.environment.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface SoftBox {
  /** Position on a sphere of radius 1 around the object (the helper scales it). */
  p: [number, number, number];
  /** Width and height in the same unit as `p`. */
  size: [number, number];
  /** Radiance. 1 is paper white, 6+ makes a bright specular line. */
  i: number;
  color?: string;
  /** Feathered edge: this many nested layers from a dim rim up to full radiance in the core. */
  nest?: number;
}

export interface StudioOptions {
  top: string;
  horizon: string;
  bottom: string;
  boxes: SoftBox[];
}

export function studioEnv(renderer: WebGLRenderer, o: StudioOptions): Texture {
  const R = 12;
  const scene = new Scene();
  const dome = new Mesh(
    new SphereGeometry(40, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { a: { value: new Color(o.top) }, b: { value: new Color(o.horizon) }, c: { value: new Color(o.bottom) } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 vP;
        void main(){ float h = normalize(vP).y; vec3 col = h > 0.0 ? mix(b, a, pow(h, 0.6)) : mix(b, c, pow(-h, 0.7)); gl_FragColor = vec4(col, 1.0); }`,
    }),
  );
  scene.add(dome);
  const disposables: { dispose(): void }[] = [dome.geometry, dome.material as ShaderMaterial];
  for (const b of o.boxes) {
    const n = Math.max(1, b.nest ?? 1);
    for (let j = 0; j < n; j++) {
      const k = n === 1 ? 1 : 1 - (0.62 * (n - 1 - j)) / (n - 1);
      const geo = new PlaneGeometry(b.size[0] * R * (j === 0 ? 1 : 1 - (0.6 * j) / n), b.size[1] * R * (j === 0 ? 1 : 1 - (0.6 * j) / n));
      const mat = new MeshBasicMaterial({ color: new Color(b.color ?? "#ffffff").multiplyScalar(b.i * (n === 1 ? 1 : (j + 1) / n)), side: DoubleSide, toneMapped: false });
      const m = new Mesh(geo, mat);
      const r = R * (1 - 0.004 * j);
      m.position.set(b.p[0] * r, b.p[1] * r, b.p[2] * r);
      m.lookAt(0, 0, 0);
      scene.add(m);
      disposables.push(geo, mat);
      void k;
    }
  }
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.02, 0.1, 100);
  pmrem.dispose();
  for (const d of disposables) d.dispose();
  const tex = target.texture;
  // the render target is only kept alive by its texture: release it together with the texture
  tex.addEventListener("dispose", () => target.dispose());
  return tex;
}

/* ------------------------------------------------------------------------------------------------------------------
 * Mask textures drawn from the exact outline (no canvas filter: shadowBlur only, so it also runs in Safari).
 * Red channel = intensity. 1024 px square, `px` pixels per mark unit.
 * ---------------------------------------------------------------------------------------------------------------- */

export const MASK_SIZE = 1024;

export interface MaskOptions {
  px: number;
  fill?: { alpha: number; blur: number };
  stroke?: { alpha: number; blur: number; width: number };
}

export function markMask(o: MaskOptions): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = MASK_SIZE;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
  const path = new Path2D(MARK_PATH);
  const off = 5000;
  const place = () => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.translate(MASK_SIZE / 2 - (MARK_WIDTH / 2) * o.px - off, MASK_SIZE / 2 - (MARK_HEIGHT / 2) * o.px);
    g.scale(o.px, o.px);
  };
  g.shadowColor = "#fff";
  g.shadowOffsetX = off;
  if (o.fill) {
    g.globalAlpha = o.fill.alpha;
    g.shadowBlur = o.fill.blur;
    place();
    g.fillStyle = "#000";
    g.fill(path);
  }
  if (o.stroke) {
    g.globalAlpha = o.stroke.alpha;
    g.shadowBlur = o.stroke.blur;
    place();
    g.strokeStyle = "#000";
    g.lineWidth = o.stroke.width;
    g.lineJoin = "round";
    g.stroke(path);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

/* ------------------------------------------------------------------------------------------------------------------
 * The wall behind the object: an opaque plane that equals the ground colour everywhere except around the mark, where
 * it carries a pool of light and whatever the variant adds (shadow, caustics, glow). It is opaque on purpose: it is
 * what transmissive materials refract.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface BackdropOptions {
  ground: Ground;
  fov: number;
  dist: number;
  z: number;
  mask: Texture;
  /** World units covered by the mask texture at scale 1. */
  maskRange: number;
  /** Extra uniforms, declarations and the body that edits `col` (linear working space). */
  uniforms?: Record<string, IUniform>;
  decl?: string;
  body?: string;
  poolStrength?: number;
  poolRadius?: number;
}

export interface Backdrop {
  mesh: Mesh;
  uniforms: Record<string, IUniform>;
  /** Wall-space factor: things at the object's depth appear this much larger on the wall. */
  k: number;
  place(markX: number, markY: number, markScale: number): void;
}

export function backdrop(o: BackdropOptions): Backdrop {
  const paper = o.ground === "paper";
  const k = (o.dist - o.z) / o.dist;
  const uniforms: Record<string, IUniform> = {
    uGround: { value: groundColor(o.ground) },
    uPoolCol: { value: new Color(paper ? "#fffffe" : "#2a313a") },
    uPoolK: { value: o.poolStrength ?? (paper ? 0.85 : 0.5) },
    uR: { value: 1 },
    uMark: { value: new Vector2() },
    uS: { value: 1 },
    uMask: { value: o.mask },
    uRange: { value: o.maskRange },
    uPaper: { value: paper ? 1 : 0 },
    ...o.uniforms,
  };
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xy; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uGround; uniform vec3 uPoolCol; uniform float uPoolK; uniform float uR; uniform vec2 uMark; uniform float uS;
      uniform sampler2D uMask; uniform float uRange; uniform float uPaper; varying vec2 vW;
      float maskAt(vec2 p, vec2 c, float sc) {
        vec2 uv = (p - c) / (uRange * uS * sc) + 0.5;
        return texture2D(uMask, uv).r;
      }
      ${o.decl ?? ""}
      void main() {
        vec3 col = uGround;
        vec2 d = (vW - uMark) / uR;
        float pool = exp(-dot(d, d) * 1.15);
        col = mix(col, uPoolCol, pool * uPoolK);
        ${o.body ?? ""}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(9000, 6000), mat);
  mesh.position.z = o.z;
  const place = (x: number, y: number, s: number) => {
    (uniforms.uMark.value as Vector2).set(x * k, y * k);
    uniforms.uS.value = s * k;
    uniforms.uR.value = MARK_HEIGHT * s * k * (o.poolRadius ?? 1.25);
  };
  return { mesh, uniforms, k, place };
}

/* ------------------------------------------------------------------------------------------------------------------
 * Composition shared by all five: the mark right of the text on wide screens, in the upper part on phones.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface Layout {
  s: number;
  x: number;
  y: number;
  visH: number;
  visW: number;
  /** 1 on wide screens, 0 on phones. */
  wide: number;
}

export interface LayoutOptions {
  hL?: number;
  hP?: number;
  xL?: number;
  xP?: number;
  yL?: number;
  yP?: number;
}

export function layoutMark(camera: PerspectiveCamera, width: number, height: number, fov: number, dist: number, o: LayoutOptions = {}): Layout {
  const a = width / height;
  camera.aspect = a;
  camera.updateProjectionMatrix();
  const visH = 2 * dist * Math.tan((fov * Math.PI) / 360);
  const visW = visH * a;
  const k = byAspect(a);
  const hgt = lerp((o.hP ?? 0.31) * visH, (o.hL ?? 0.74) * visH, k);
  return {
    s: hgt / MARK_HEIGHT,
    x: lerp((o.xP ?? 0.13) * visW, (o.xL ?? 0.27) * visW, k),
    y: lerp((o.yP ?? 0.3) * visH, (o.yL ?? -0.02) * visH, k),
    visH,
    visW,
    wide: k,
  };
}

/**
 * Tilts the normals of the two big faces gently away from the centre of the mark, as if each face were a very shallow
 * pillow. The silhouette and the positions are untouched; what changes is that a reflection now slides across the face
 * instead of filling it with one flat tone. `k` is the tilt at the outer edge (about 0.2 = 11 degrees).
 */
export function bendNormals(geometry: BufferGeometry, k: number, radius = 60): void {
  const pos = geometry.getAttribute("position");
  const nor = geometry.getAttribute("normal");
  for (let i = 0; i < pos.count; i++) {
    const nz = nor.getZ(i);
    if (Math.abs(nz) < 0.9) continue;
    const s = Math.sign(nz);
    const x = nor.getX(i) + (k * pos.getX(i)) / radius;
    const y = nor.getY(i) + (k * pos.getY(i)) / radius;
    const l = Math.hypot(x, y, nz) || 1;
    nor.setXYZ(i, x / l, y / l, nz / l);
    void s;
  }
  nor.needsUpdate = true;
}
