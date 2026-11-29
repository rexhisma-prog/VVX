import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import type { Address } from "viem";
import { DEFAULT_CHAIN, isSupportedChain } from "./config/chains";
import { useRegistry } from "./hooks/useRegistry";

export type Tab = "dashboard" | "create" | "manage";
const TABS: Tab[] = ["dashboard", "create", "manage"];

interface AppState {
  tab: Tab;
  setTab: (t: Tab) => void;
  /** Chain used for all reads: the wallet's chain if supported, else BSC Testnet. */
  chainId: number;
  selected?: Address;
  select: (a: Address | undefined) => void;
}

const Ctx = createContext<AppState | null>(null);
const SEL_KEY = "bsc-token-manager:v1:selected";

function tabFromHash(): Tab {
  const h = window.location.hash.replace("#/", "").replace("#", "") as Tab;
  return TABS.includes(h) ? h : "dashboard";
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { chainId: walletChain } = useAccount();
  const chainId = isSupportedChain(walletChain) ? walletChain! : DEFAULT_CHAIN.id;
  const tokens = useRegistry(chainId);

  const [tab, setTabState] = useState<Tab>(tabFromHash);
  useEffect(() => {
    const on = () => setTabState(tabFromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const setTab = useCallback((t: Tab) => {
    window.location.hash = `/${t}`;
    setTabState(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const [selectedMap, setSelectedMap] = useState<Record<number, Address | undefined>>(() => {
    try {
      return JSON.parse(localStorage.getItem(SEL_KEY) || "{}");
    } catch {
      return {};
    }
  });
  const select = useCallback(
    (a: Address | undefined) => {
      setSelectedMap((m) => {
        const next = { ...m, [chainId]: a };
        try {
          localStorage.setItem(SEL_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [chainId],
  );

  // Fall back to the most recent tracked token on this chain.
  const stored = selectedMap[chainId];
  const selected =
    stored && tokens.some((t) => t.address.toLowerCase() === stored.toLowerCase()) ? stored : tokens[0]?.address;

  const value = useMemo(() => ({ tab, setTab, chainId, selected, select }), [tab, setTab, chainId, selected, select]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState outside provider");
  return v;
}
