"use client";

import { useEffect, useRef } from "react";
import { startEngine } from "./engine";
import { createSite } from "./variants/assemble";

interface Props {
  /** The intro clock started: swap the flat mark for the canvas. */
  onIntro: () => void;
  /** WebGL failed, the context was lost or a frame threw: show the flat mark for good. */
  onFail: () => void;
}

/**
 * The 3D mark behind the contact section (variant 21, ink ground). A separate chunk: it is requested only after the
 * gate in `ContactMark` said yes. The host fills the section; the canvas is `aria-hidden` and takes no pointer events.
 */
export default function SiteMark3D({ onIntro, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    let engine: { dispose(): void } | null = null;
    void (async () => {
      try {
        if (!host.current || !canvas.current) return;
        const e = await startEngine({ canvas: canvas.current, host: host.current, factory: createSite, ground: "ink", waitForView: true, onIntroStart: onIntro, onFail: () => !cancelled && onFail() });
        if (cancelled) e?.dispose();
        else engine = e;
      } catch {
        if (!cancelled) onFail();
      }
    })();
    return () => {
      cancelled = true;
      engine?.dispose();
    };
  }, [onIntro, onFail]);
  return (
    <div ref={host} className="tn-cmark-gl" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
