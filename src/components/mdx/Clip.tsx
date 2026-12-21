"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useMotionEnabled } from "@/lib/useMotionEnabled";
import { useWideViewport, WIDE_MIN } from "@/lib/useWideViewport";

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
 * Plays the video by itself only while it is on screen and only when motion is allowed. A pause by the visitor
 * (through the browser's own controls) is respected until they press play again.
 */
function useClipPlayback(ref: RefObject<HTMLVideoElement | null>, motion: boolean, mounted = true) {
  useEffect(() => {
    const video = ref.current;
    if (!video || !motion || !mounted || typeof IntersectionObserver === "undefined") return;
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
  }, [ref, motion, mounted]);
}

/**
 * A short silent screen recording inside a case study. It plays by itself only while it is on screen and only
 * when motion is allowed; the browser's own controls pause it, and a pause by the visitor is respected.
 */
export function Clip({ src, poster, width, height, label, title }: ClipProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionEnabled();
  useClipPlayback(ref, motion);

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

/**
 * A portrait phone recording in a phone frame, for wide viewports only (the station page's stage already plays the same
 * recording on narrow ones). Below `WIDE_MIN` the frame is not displayed and the video element does not exist, so nothing
 * is requested; on a wide viewport the frame holds its space from the first paint and the video mounts after hydration.
 * Same playback rules as `Clip`.
 */
export function PhoneClip({ src, poster, width, height, label, title }: ClipProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotionEnabled();
  const wide = useWideViewport(WIDE_MIN);
  useClipPlayback(ref, motion, wide);
  const ratio = Number(width) / Number(height);

  return (
    <figure className="my-8 hidden min-[900px]:block" data-phone-clip="">
      <div
        className="mx-auto w-[15rem] overflow-hidden rounded-[2.2rem] border-[0.55rem] border-[#1a1d24] bg-[#05060A]"
        style={{ aspectRatio: String(ratio) }}
      >
        {wide ? (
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
            preload="none"
            className="block h-full w-full object-cover"
          />
        ) : null}
      </div>
      {title ? <figcaption className="mt-3 text-center text-sm">{title}</figcaption> : null}
    </figure>
  );
}
