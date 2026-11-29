import { useSyncExternalStore } from "react";
import { registry, type TrackedToken } from "../lib/registry";

export function useRegistry(chainId?: number): TrackedToken[] {
  const all = useSyncExternalStore(registry.subscribe, registry.getAll, registry.getAll);
  return chainId === undefined ? all : all.filter((t) => t.chainId === chainId);
}
