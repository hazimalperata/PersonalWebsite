import {
  BufferGeometry,
  Color,
  Material,
  Mesh,
  type Object3D,
  type Scene,
  type Texture,
} from "three";
import { groundHex, type Ground } from "./palette";

/** Disposes every geometry, material and texture reachable from the scene. */
export function disposeScene(scene: Scene): void {
  const seen = new Set<unknown>();
  const free = (o: unknown) => {
    if (!o || seen.has(o)) return;
    seen.add(o);
    (o as { dispose?: () => void }).dispose?.();
  };
  scene.traverse((obj: Object3D) => {
    const m = obj as Mesh;
    if (m.geometry instanceof BufferGeometry) free(m.geometry);
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats as Material[]) {
      for (const v of Object.values(mat)) if (v && (v as Texture).isTexture) free(v);
      free(mat);
    }
    free((obj as unknown as { instanceMatrix?: unknown }).instanceMatrix ? obj : null);
  });
  if (scene.background && (scene.background as Texture).isTexture) free(scene.background);
}

export function groundColor(g: Ground): Color {
  return new Color(groundHex(g));
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Blend by aspect ratio: 0 at `a0` (portrait), 1 at `a1` (landscape). */
export const byAspect = (aspect: number, a0 = 0.7, a1 = 1.35) => smoothstep(a0, a1, aspect);

/** Small deterministic generator, so layouts do not change between renders. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
