/**
 * The gate in front of the 3D mark on the home page. Pure, no `three`: it decides whether the mark's code may be
 * requested at all. The flat mark stays in place whenever the answer is no.
 */
export interface GateInput {
  /** `useMotionEnabled()`: false when the visitor asked for reduced motion. */
  motion: boolean;
  /** `navigator.connection.saveData`. */
  saveData: boolean;
  /** The section is within about one viewport of the screen. */
  near: boolean;
  /** An earlier frame error or lost context. */
  failed: boolean;
}

export const mayLoadMark = (g: GateInput): boolean => g.motion && !g.saveData && g.near && !g.failed;

export function prefersSaveData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return c?.saveData === true;
}

/** A throwaway WebGL probe, run only after the gate said yes (so it costs nothing on pages that never get here). */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    const ok = !!gl;
    (gl as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
