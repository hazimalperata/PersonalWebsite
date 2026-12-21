export type IdleHandle = { cancel: () => void };

/** Runs `fn` once the page is idle (never delays first paint); falls back to a timer where requestIdleCallback is missing. */
export function whenIdle(fn: () => void, timeout: number): IdleHandle {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout });
    return { cancel: () => window.cancelIdleCallback(id) };
  }
  const id = window.setTimeout(fn, 200);
  return { cancel: () => window.clearTimeout(id) };
}
