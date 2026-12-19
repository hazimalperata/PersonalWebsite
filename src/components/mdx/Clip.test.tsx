// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

let motion = true;
vi.mock("@/components/signal/useMotionEnabled", () => ({ useMotionEnabled: () => motion }));

import { Clip } from "./Clip";

type Report = (entries: Array<{ isIntersecting: boolean }>) => void;
let report: Report | null = null;

class FakeObserver {
  constructor(callback: Report) {
    report = callback;
  }
  observe() {}
  disconnect() {
    report = null;
  }
}

/** jsdom has no playback: keep `paused` and the events in step with play() and pause(). */
function fakePlayback(video: HTMLVideoElement) {
  let paused = true;
  Object.defineProperty(video, "paused", { configurable: true, get: () => paused });
  const play = vi.fn(async () => {
    paused = false;
    fireEvent.play(video);
  });
  const pause = vi.fn(() => {
    if (paused) return;
    paused = true;
    fireEvent.pause(video);
  });
  video.play = play;
  video.pause = pause;
  return { play, pause };
}

function renderClip() {
  render(<Clip src="/demo.mp4" poster="/demo.webp" width="1040" height="380" label="A track is skipped" />);
  const video = screen.getByLabelText<HTMLVideoElement>("A track is skipped");
  return { video, ...fakePlayback(video) };
}

describe("Clip", () => {
  beforeEach(() => {
    motion = true;
    report = null;
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("is silent, has controls and reserves its space before it loads", () => {
    const { video } = renderClip();
    expect(video.muted).toBe(true);
    expect(video.controls).toBe(true);
    expect(video.getAttribute("preload")).toBe("none");
    expect(video.getAttribute("width")).toBe("1040");
    expect(video.getAttribute("height")).toBe("380");
  });

  it("plays while it is on screen and rests while it is not", () => {
    const { play, pause } = renderClip();
    expect(play).not.toHaveBeenCalled();
    report?.([{ isIntersecting: true }]);
    expect(play).toHaveBeenCalledTimes(1);
    report?.([{ isIntersecting: false }]);
    expect(pause).toHaveBeenCalledTimes(1);
    report?.([{ isIntersecting: true }]);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("stays paused after the visitor paused it, until they press play", () => {
    const { video, play } = renderClip();
    report?.([{ isIntersecting: true }]);
    video.pause();
    report?.([{ isIntersecting: false }]);
    report?.([{ isIntersecting: true }]);
    expect(play).toHaveBeenCalledTimes(1);

    void video.play();
    report?.([{ isIntersecting: false }]);
    report?.([{ isIntersecting: true }]);
    expect(play).toHaveBeenCalledTimes(3);
  });

  it("never starts by itself with reduced motion", () => {
    motion = false;
    const { video, play } = renderClip();
    expect(report).toBeNull();
    expect(play).not.toHaveBeenCalled();
    expect(video.controls).toBe(true);
  });
});
