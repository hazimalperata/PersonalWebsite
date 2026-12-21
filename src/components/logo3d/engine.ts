import {
  NeutralToneMapping,
  PMREMGenerator,
  SRGBColorSpace,
  WebGLRenderer,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap } from "@/components/transit/gsap";
import { clamp } from "./common";
import type { Ground } from "./palette";
import type { FrameInput, Variant, VariantFactory } from "./types";

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  /** Element whose size the canvas follows. */
  host: HTMLElement;
  /** Element whose position in the viewport drives the scroll value (default: the host's parent). */
  section?: HTMLElement | null;
  /** Builds the scene (the contact mark and the story scenes both hand the engine their own factory). */
  factory: VariantFactory;
  ground: Ground;
  /**
   * Draw nothing until the visibility observer reports the host on screen (the logo, which sits low on the page).
   * Off by default: a story scene draws its first frame at once, wherever it is, and becomes ready.
   */
  waitForView?: boolean;
  onFirstFrame?: () => void;
  /** The intro clock has started: the section is about 40 percent visible (called once). */
  onIntroStart?: () => void;
  /** WebGL could not start, or the context was lost: the caller shows the static fallback. */
  onFail?: () => void;
}

export interface Engine {
  dispose(): void;
}

/**
 * The one engine behind the contact mark and the story scenes: renderer, the single GSAP-ticker loop, visibility gating, pointer and scroll
 * input (eased), resize and disposal. A variant only builds a scene and animates it.
 */
export async function startEngine(o: EngineOptions): Promise<Engine | null> {
  const { canvas, host } = o;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      stencil: false,
      powerPreference: "high-performance",
    });
  } catch {
    o.onFail?.();
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;

  const pmrem = new PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  const env: Texture = envTarget.texture;
  envScene.traverse((c) => {
    const m = c as { geometry?: { dispose(): void }; material?: { dispose(): void } };
    m.geometry?.dispose();
    m.material?.dispose();
  });
  pmrem.dispose();

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  let width = Math.max(1, host.clientWidth);
  let height = Math.max(1, host.clientHeight);
  const dprFor = (w: number) => Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 2);
  let dpr = dprFor(width);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);

  let variant: Variant;
  try {
    variant = o.factory({ renderer, ground: o.ground, width, height, coarse, env });
  } catch (e) {
    envTarget.dispose();
    renderer.dispose();
    o.onFail?.();
    throw e;
  }

  let disposed = false;
  // with waitForView the loop waits for the visibility observer to say the host is on screen
  let onScreen = !o.waitForView;
  let introStarted = false;
  let introSignalled = false;
  let first = true;

  /* ---- input ---- */
  const target = { x: 0, y: 0 };
  const eased = { x: 0, y: 0, scroll: 0 };
  let scrollTarget = 0;
  let mouseSeen = false;
  const sectionEl = () => o.section ?? host.parentElement;
  const measureScroll = () => {
    const el = sectionEl();
    if (!el) return;
    const r = el.getBoundingClientRect();
    scrollTarget = clamp(-r.top / Math.max(1, window.innerHeight), -1, 1);
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    mouseSeen = true;
    target.x = (e.clientX / window.innerWidth) * 2 - 1;
    target.y = -((e.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("scroll", measureScroll, { passive: true });
  measureScroll();
  eased.scroll = scrollTarget;

  /* ---- size ---- */
  const ro = new ResizeObserver(() => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    if (w === width && h === height) return;
    width = w;
    height = h;
    dpr = dprFor(w);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    variant.resize(w, h);
    measureScroll();
  });
  ro.observe(host);

  /* ---- visibility ---- */
  // the intro starts once about 40 percent of the section is in view (it sits at the bottom of the page), and only once
  const io = new IntersectionObserver(
    ([e]) => {
      onScreen = e.isIntersecting;
      const need = Math.min(e.boundingClientRect.height, window.innerHeight) * 0.4;
      if (e.isIntersecting && e.intersectionRect.height >= need) introStarted = true;
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1] },
  );
  io.observe(host);

  /* ---- context loss ---- */
  const onLost = (e: Event) => {
    e.preventDefault();
    if (disposed) return;
    dispose();
    o.onFail?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  /* ---- loop: the one GSAP ticker ---- */
  let t = 0;
  let it = 0;
  let last = 0;
  const frame: FrameInput = { t: 0, it: 0, dt: 0, px: 0, py: 0, scroll: 0, width, height };

  const tick = (time: number) => {
    if (disposed || !onScreen || document.hidden) {
      last = 0;
      return;
    }
    const dt = last ? clamp(time - last, 0, 0.05) : 1 / 60;
    last = time;
    t += dt;
    it = introStarted ? it + dt : 0;
    if (introStarted && !introSignalled) {
      introSignalled = true;
      o.onIntroStart?.();
    }
    const drift = !mouseSeen || coarse;
    const tx = drift ? Math.sin(t * 0.21) * 0.55 : target.x;
    const ty = drift ? Math.cos(t * 0.17) * 0.35 : target.y;
    const k = 1 - Math.exp(-dt * 3.2);
    eased.x += (tx - eased.x) * k;
    eased.y += (ty - eased.y) * k;
    eased.scroll += (scrollTarget - eased.scroll) * (1 - Math.exp(-dt * 9));
    frame.t = t;
    frame.it = it;
    frame.dt = dt;
    frame.px = eased.x;
    frame.py = eased.y;
    frame.scroll = eased.scroll;
    frame.width = width;
    frame.height = height;
    try {
      variant.update(frame);
      renderer.render(variant.scene, variant.camera);
    } catch {
      // a broken frame must never take the shared ticker down: stop and let the caller show the static fallback
      dispose();
      o.onFail?.();
      return;
    }
    if (first) {
      first = false;
      o.onFirstFrame?.();
    }
  };
  gsap.ticker.add(tick);

  function dispose() {
    if (disposed) return;
    disposed = true;
    gsap.ticker.remove(tick);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("scroll", measureScroll);
    canvas.removeEventListener("webglcontextlost", onLost);
    ro.disconnect();
    io.disconnect();
    variant.dispose();
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { dispose };
}
