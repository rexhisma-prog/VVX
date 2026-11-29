/**
 * Local list of tokens this browser deployed or imported. It stores ONLY public
 * identifiers (addresses, tx hashes, block numbers) — never balances or keys.
 * Every number shown in the UI is read live from the blockchain.
 */
import type { Address, Hash } from "viem";

export interface TrackedToken {
  address: Address;
  chainId: number;
  name: string;
  symbol: string;
  decimals: number;
  /** Whole-token initial supply as entered at deployment (string to keep precision). */
  initialSupply?: string;
  deployer?: Address;
  txHash?: Hash;
  /** Block the contract was created in, as a decimal string. */
  deployBlock?: string;
  createdAt: number;
  source: "deployed" | "imported";
}

const KEY = "bsc-token-manager:v1:tokens";
const listeners = new Set<() => void>();

function read(): TrackedToken[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as TrackedToken[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let cache: TrackedToken[] = read();

function write(list: TrackedToken[]) {
  cache = list;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: keep in memory */
  }
  listeners.forEach((l) => l());
}

export const registry = {
  getAll: () => cache,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  upsert(token: TrackedToken) {
    const others = cache.filter(
      (t) => !(t.chainId === token.chainId && t.address.toLowerCase() === token.address.toLowerCase()),
    );
    write([token, ...others]);
  },
  remove(chainId: number, address: string) {
    write(cache.filter((t) => !(t.chainId === chainId && t.address.toLowerCase() === address.toLowerCase())));
  },
};

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      cache = read();
      listeners.forEach((l) => l());
    }
  });
}
