// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useWideViewport, WIDE_MIN } from "@/lib/useWideViewport";

/** A matchMedia whose result and listeners the test drives. */
function mockMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  const asked: string[] = [];
  vi.stubGlobal("matchMedia", (q: string) => {
    asked.push(q);
    return {
      get matches() {
        return matches;
      },
      media: q,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    };
  });
  return {
    asked,
    listeners,
    set(next: boolean) {
      matches = next;
      listeners.forEach((fn) => fn());
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useWideViewport", () => {
  it("asks for 900px by default and reads the current answer", () => {
    const m = mockMedia(true);
    const { result } = renderHook(() => useWideViewport());
    expect(WIDE_MIN).toBe(900);
    expect(m.asked).toContain("(min-width: 900px)");
    expect(result.current).toBe(true);
  });

  it("follows the change event, in both directions, and lets go of the listener on unmount", () => {
    const m = mockMedia(false);
    const { result, unmount } = renderHook(() => useWideViewport(1200));
    expect(m.asked).toContain("(min-width: 1200px)");
    expect(result.current).toBe(false);
    act(() => m.set(true));
    expect(result.current).toBe(true);
    act(() => m.set(false));
    expect(result.current).toBe(false);
    expect(m.listeners.size).toBe(1);
    unmount();
    expect(m.listeners.size).toBe(0);
  });

  it("the server render says false, even on a wide screen: the narrow version (the clip) is what the server sends", () => {
    mockMedia(true);
    function Probe() {
      return <span>{String(useWideViewport())}</span>;
    }
    expect(renderToString(<Probe />)).toContain("false");
  });
});
