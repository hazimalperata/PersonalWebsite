import type { Camera, Scene, Texture, WebGLRenderer } from "three";
import type { Ground } from "./palette";

/** What the engine hands every variant once per frame. All values are already eased. */
export interface FrameInput {
  /** Seconds since the engine started. */
  t: number;
  /** Seconds since the intro started (waits for a visible tab and section). */
  it: number;
  /** Seconds since the last frame, clamped. */
  dt: number;
  /** Pointer in -1..1 (x right, y up). Slow autonomous drift on touch devices and before the first mouse move. */
  px: number;
  py: number;
  /** Scroll position of the stage relative to its section: 0 at rest, -1 below the fold, +1 scrolled fully out. */
  scroll: number;
  width: number;
  height: number;
}

export interface VariantContext {
  renderer: WebGLRenderer;
  ground: Ground;
  width: number;
  height: number;
  /** Touch-first device or narrow screen: lighter settings. */
  coarse: boolean;
  /** Shared generated studio environment (PMREM). Owned and disposed by the engine. */
  env: Texture;
}

export interface Variant {
  scene: Scene;
  camera: Camera;
  update(f: FrameInput): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export type VariantFactory = (ctx: VariantContext) => Variant;
