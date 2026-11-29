import type { Address } from "viem";
import { useTransferHistory } from "../hooks/useTransferHistory";
import { explorerAddress, explorerToken, explorerTx } from "../config/chains";
import { formatToken, shortAddress } from "../lib/format";
import { EmptyState, ExternalLink } from "./ui";
import { IconActivity, IconArrowDownLeft, IconArrowUpRight, IconPlus, IconRefresh, IconSpinner } from "./Icons";

const ZERO = "0x0000000000000000000000000000000000000000";

export function TransferList(props: {
  chainId: number;
  token?: Address;
  account?: Address;
  decimals?: number;
  symbol?: string;
  fromBlock?: bigint;
  limit?: number;
}) {
  const { chainId, token, account, decimals, symbol, fromBlock, limit } = props;
  const q = useTransferHistory({ chainId, token, account, fromBlock, limit });

  if (!token) {
    return (
      <EmptyState icon={<IconActivity />} title="No token selected">
        Deploy or import a token to see its on-chain transactions.
      </EmptyState>
    );
  }
  if (q.isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-14 w-full" />
        ))}
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
        Could not read logs from the RPC node: {(q.error as Error)?.message?.slice(0, 160)}
        <button className="btn-ghost mt-3 !py-1.5 text-xs" onClick={() => q.refetch()}>
          <IconRefresh width={14} /> Retry
        </button>
      </div>
    );
  }

  const logs = q.data?.logs ?? [];
  return (
    <div>
      {logs.length === 0 ? (
        <EmptyState icon={<IconActivity />} title="No transfers found">
          {account ? "No transfers to or from your wallet" : "No transfers"} in the scanned block range.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-white/[0.04]">
          {logs.map((l) => {
            const mint = l.from === ZERO;
            const incoming = account && l.to.toLowerCase() === account.toLowerCase();
            const counterparty = mint ? null : incoming ? l.from : l.to;
            return (
              <li key={`${l.hash}-${l.logIndex}`} className="flex items-center gap-3 py-3 animate-fade-up">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                    mint ? "bg-sky-500/10 text-sky-400" : incoming ? "bg-emerald-500/10 text-emerald-400" : "bg-zinc-500/10 text-zinc-300"
                  }`}
                >
                  {mint ? <IconPlus width={16} /> : incoming ? <IconArrowDownLeft width={16} /> : <IconArrowUpRight width={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-zinc-100">
                    {mint ? "Initial mint" : !account ? "Transfer" : incoming ? "Received" : "Sent"}
                  </div>
                  <div className="truncate text-xs text-zinc-500">
                    {mint ? (
                      <>to <a className="mono hover:text-zinc-300" href={explorerAddress(chainId, l.to)} target="_blank" rel="noopener noreferrer">{shortAddress(l.to)}</a></>
                    ) : account ? (
                      <>
                        {incoming ? "from" : "to"}{" "}
                        <a className="mono hover:text-zinc-300" href={explorerAddress(chainId, counterparty!)} target="_blank" rel="noopener noreferrer">
                          {shortAddress(counterparty!)}
                        </a>
                      </>
                    ) : (
                      <span className="mono">{shortAddress(l.from)} → {shortAddress(l.to)}</span>
                    )}{" "}
                    · block {l.blockNumber.toString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-sm font-semibold ${incoming || mint ? "text-emerald-300" : "text-zinc-200"}`}>
                    {account ? (incoming || mint ? "+" : "−") : ""}
                    {formatToken(l.value, decimals)} <span className="text-xs font-normal text-zinc-500">{symbol}</span>
                  </div>
                  <ExternalLink href={explorerTx(chainId, l.hash)} className="mono text-[11px]">
                    {shortAddress(l.hash, 4)}
                  </ExternalLink>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600">
        <span className="flex items-center gap-1.5">
          {q.isFetching && <IconSpinner width={12} height={12} />}
          Read live from chain · blocks {q.data?.scannedFrom.toString()}–{q.data?.latest.toString()}
          {q.data?.truncated && " (older history on BscScan)"}
        </span>
        <ExternalLink href={explorerToken(chainId, token)} className="text-[11px]">Full history on BscScan</ExternalLink>
      </div>
    </div>
  );
}
