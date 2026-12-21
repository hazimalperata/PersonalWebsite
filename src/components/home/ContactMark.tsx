"use client";

import { useCallback, useEffect, useState, type ComponentType } from "react";
import { FlatMark } from "@/components/logo3d/FlatMark";
import { hasWebGL, mayLoadMark, prefersSaveData } from "@/components/logo3d/markGate";
import { whenIdle } from "@/components/scene3d/idle";
import { useMotionEnabled } from "@/lib/useMotionEnabled";

type MarkProps = { onIntro: () => void; onFail: () => void };

/**
 * The mark behind the contact section: flat SVG in its resting place until the 3D intro starts (about 40 percent of
 * the section visible, once per visit), and for good with reduced motion, without WebGL, with data saving on, or
 * after a failure. `root` is the section; the mark fills it and sits behind the copy.
 */
export function ContactMark({ root }: { root: React.RefObject<HTMLElement | null> }) {
  const motion = useMotionEnabled();
  const [near, setNear] = useState(false);
  const [Mark, setMark] = useState<ComponentType<MarkProps> | null>(null);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  // only read once the section may load; never rendered on the server, so the lazy initial value is safe
  const [saveData] = useState(() => typeof navigator !== "undefined" && prefersSaveData());

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "100% 0px 100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  const may = mayLoadMark({ motion, saveData, near, failed });
  useEffect(() => {
    if (!may) return;
    let off = false;
    // The mark's code (and `three`) is a separate chunk, requested here and nowhere else: not in the page's own
    // JavaScript, not preloaded. Imported by hand (not React.lazy), so no script tag for it is ever emitted up front.
    const idle = whenIdle(() => {
      if (!hasWebGL()) {
        setFailed(true);
        return;
      }
      import("@/components/logo3d/SiteMark3D").then(
        (m) => !off && setMark(() => m.default),
        () => !off && setFailed(true),
      );
    }, 2000);
    return () => {
      off = true;
      idle.cancel();
    };
  }, [may]);

  const onIntro = useCallback(() => setLive(true), []);
  const onFail = useCallback(() => {
    setFailed(true);
    setLive(false);
    setMark(null);
  }, []);

  const gl = motion && !failed && Mark !== null;
  return (
    <div className="tn-cmark" data-live={gl && live ? "1" : undefined} aria-hidden="true">
      <FlatMark className="tn-cmark-flat" />
      {gl && Mark ? <Mark onIntro={onIntro} onFail={onFail} /> : null}
    </div>
  );
}
