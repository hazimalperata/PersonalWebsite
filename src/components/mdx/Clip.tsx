"use client";

import { useEffect, useRef } from "react";
import { useMotionEnabled } from "@/components/signal/useMotionEnabled";

interface ClipProps {
  src: string;
  poster: string;
  /** Real pixel size of the file: reserves the space before anything loads. MDX passes strings. */
  width: number | string;
  height: number | string;
  /** Says what happens in the clip, for people who cannot see it. */
  label: string;
  title?: string;
}

/**
 * A short silent screen recording inside a case study. It plays by itself only while it is on screen and only
 * when motion is allowed; the browser's own controls pause it, and a pause by the visitor is respected.
 */
export function Clip({ src, poster, width, height, label, title }: ClipProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionEnabled();

  useEffect(() => {
    const video = ref.current;
    if (!video || !motion || typeof IntersectionObserver === "undefined") return;
    let leaving = false;
    let pausedByVisitor = false;
    const onPause = () => {
      if (!leaving) pausedByVisitor = true;
      leaving = false;
    };
    const onPlay = () => {
      pausedByVisitor = false;
    };
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries[entries.length - 1]?.isIntersecting;
        if (visible && !pausedByVisitor) {
          // Rejected when the browser blocks autoplay or the clip leaves before it loads: the poster stays.
          video.play().catch(() => {});
        } else if (!visible && !video.paused) {
          leaving = true;
          video.pause();
        }
      },
      { threshold: 0.4 },
    );
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);
    io.observe(video);
    return () => {
      io.disconnect();
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
      video.pause();
    };
  }, [motion]);

  return (
    <figure className="my-8">
      <video
        ref={ref}
        src={src}
        poster={poster}
        width={width}
        height={height}
        aria-label={label}
        muted
        loop
        playsInline
        controls
        preload="none"
        className="h-auto w-full rounded-lg"
      />
      {title ? <figcaption className="mt-2 text-sm">{title}</figcaption> : null}
    </figure>
  );
}
