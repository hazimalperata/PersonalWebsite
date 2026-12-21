"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Line, Network, Station } from "@/lib/network";

export interface StationRef {
  line: Line;
  station: Station;
  /** Index within the line. */
  at: number;
  /** Index across the whole network. */
  global: number;
}

const NetworkContext = createContext<Network | null>(null);

/** Flattens the network into stations in network order. */
export function listStations(network: Network): StationRef[] {
  let global = 0;
  return network.lines.flatMap((line) => line.stations.map((station, at) => ({ line, station, at, global: global++ })));
}

/** Looks a station up by slug; null for a slug that is on no line. */
export function findStation(network: Network, slug: string): StationRef | null {
  return listStations(network).find((s) => s.station.slug === slug) ?? null;
}

export function NetworkProvider({ network, children }: { network: Network; children: ReactNode }) {
  return <NetworkContext.Provider value={network}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): Network {
  const network = useContext(NetworkContext);
  if (!network) throw new Error("useNetwork must be used inside NetworkProvider");
  return network;
}

export function useStations(): StationRef[] {
  const network = useNetwork();
  return useMemo(() => listStations(network), [network]);
}
