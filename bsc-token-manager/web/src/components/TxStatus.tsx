import type { Hash } from "viem";
import { useConfirmations } from "../hooks/useConfirmations";
import { explorerTx } from "../config/chains";
import { shortAddress } from "../lib/format";
import { CopyButton, ExternalLink } from "./ui";
import { IconCheck, IconSpinner, IconX } from "./Icons";

const TARGET = 12;

/** Live view of a transaction: pending → mined → N confirmations. */
export function TxStatus({ chainId, hash, label = "Transaction" }: { chainId: number; hash: Hash; label?: string }) {
  const { receipt, confirmations } = useConfirmations(chainId, hash);
  const failed = receipt.data?.status === "reverted" || receipt.isError;
  const mined = receipt.data?.status === "success";
  const pct = Math.min(100, (confirmations / TARGET) * 100);

  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`grid h-8 w-8 place-items-center rounded-full ${
              failed ? "bg-red-500/15 text-red-400" : mined ? "bg-emerald-500/15 text-emerald-400" : "bg-sky-500/15 text-sky-400"
            }`}
          >
            {failed ? <IconX width={16} /> : mined ? <IconCheck width={16} /> : <IconSpinner width={16} />}
          </span>
          <div>
            <div className="text-sm font-medium text-zinc-100">
              {label} {failed ? "failed" : mined ? "confirmed" : "pending"}
            </div>
            <div className="text-xs text-zinc-500">
              {failed
                ? "Reverted on-chain"
                : mined
                  ? `Block #${receipt.data!.blockNumber.toString()} · ${confirmations} confirmation${confirmations === 1 ? "" : "s"}`
                  : "Waiting to be included in a block…"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <CopyButton value={hash} />
          <ExternalLink href={explorerTx(chainId, hash)} className="mono text-xs">
            {shortAddress(hash, 6)}
          </ExternalLink>
        </div>
      </div>
      {!failed && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-700">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-700"
            style={{ width: `${mined ? Math.max(pct, 8) : 4}%` }}
          />
        </div>
      )}
      {mined && receipt.data && (
        <div className="mt-2 flex justify-between text-[11px] text-zinc-500">
          <span>Gas used: {receipt.data.gasUsed.toLocaleString()}</span>
          <span>{confirmations >= TARGET ? "Finalised (12+ confirmations)" : `${confirmations}/${TARGET} confirmations`}</span>
        </div>
      )}
    </div>
  );
}
