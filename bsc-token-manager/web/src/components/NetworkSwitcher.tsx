import { useAccount, useSwitchChain } from "wagmi";
import { CHAIN_META, SUPPORTED_CHAINS, isSupportedChain } from "../config/chains";
import { errorMessage } from "../lib/format";
import { IconSpinner } from "./Icons";

export function NetworkSwitcher() {
  const { chainId, isConnected } = useAccount();
  const { switchChain, isPending } = useSwitchChain();

  if (!isConnected) return null;
  const supported = isSupportedChain(chainId);

  return (
    <div className="relative">
      <select
        aria-label="Network"
        value={supported ? chainId : ""}
        disabled={isPending}
        onChange={(e) => switchChain({ chainId: Number(e.target.value) })}
        className={`appearance-none rounded-xl border bg-ink-900 py-2 pl-8 pr-8 text-sm font-medium outline-none transition focus:ring-4 focus:ring-emerald-500/10 ${
          supported
            ? chainId === 56
              ? "border-amber-500/40 text-amber-200"
              : "border-white/[0.08] text-zinc-200 hover:border-emerald-500/40"
            : "border-red-500/40 text-red-300"
        }`}
      >
        {!supported && <option value="">Wrong network</option>}
        {SUPPORTED_CHAINS.map((c) => (
          <option key={c.id} value={c.id}>
            {CHAIN_META[c.id].short} ({c.id})
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
        {isPending ? (
          <IconSpinner width={14} height={14} className="text-emerald-400" />
        ) : (
          <span className={`block h-2 w-2 rounded-full ${supported ? (chainId === 56 ? "bg-amber-400" : "bg-emerald-400") : "bg-red-400"}`} />
        )}
      </span>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500">▾</span>
    </div>
  );
}

export function WrongNetworkBanner() {
  const { chainId, isConnected } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();
  if (!isConnected || isSupportedChain(chainId)) return null;
  return (
    <div className="card animate-fade-up flex flex-col gap-3 border-red-500/30 bg-red-500/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-sm">
        <p className="font-semibold text-red-200">Unsupported network (chain ID {chainId})</p>
        <p className="text-red-200/70">Switch to BNB Smart Chain Testnet (chain ID 97) to continue.</p>
        {error && <p className="mt-1 text-xs text-red-300">{errorMessage(error)}</p>}
      </div>
      <button className="btn-primary" disabled={isPending} onClick={() => switchChain({ chainId: 97 })}>
        {isPending && <IconSpinner />} Switch to BSC Testnet
      </button>
    </div>
  );
}
