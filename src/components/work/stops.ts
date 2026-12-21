import type { Line, Network } from "@/lib/network";
import type { StationRef } from "@/components/transit/NetworkProvider";

// Pure helpers, usable on the server and in client components. (`findStation` lives in a client module, so a server
// component cannot call it.)

/** Every station in network order. */
export function allStops(network: Network): StationRef[] {
  let global = 0;
  return network.lines.flatMap((line: Line) =>
    line.stations.map((station, at) => ({
      line,
      station,
      at,
      global: global++,
    })),
  );
}

/** The station with this slug, or null when it is on no line. */
export function locate(network: Network, slug: string): StationRef | null {
  return allStops(network).find((s) => s.station.slug === slug) ?? null;
}

export interface Neighbours {
  next: StationRef;
  prev: StationRef;
  /** True when `next` is on another line (this is the last station of its line). */
  change: boolean;
}

/**
 * Next and previous stop along the line. After the last station of a line comes the first station of the next
 * line ("change here"); after the last line, the first station of the first line.
 */
export function neighbours(network: Network, here: StationRef): Neighbours | null {
  const all = allStops(network);
  if (all.length < 2) return null;
  const i = all.findIndex((s) => s.station.slug === here.station.slug);
  if (i < 0) return null;
  const next = all[(i + 1) % all.length];
  const prev = all[(i - 1 + all.length) % all.length];
  return { next, prev, change: next.line.id !== here.line.id };
}
