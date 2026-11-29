import { useBlockNumber, useWaitForTransactionReceipt } from "wagmi";
import type { Hash } from "viem";

/** Tracks a transaction until mined and counts confirmations live. */
export function useConfirmations(chainId: number, hash?: Hash) {
  const receipt = useWaitForTransactionReceipt({ chainId, hash, query: { enabled: Boolean(hash) } });
  const { data: block } = useBlockNumber({ chainId, watch: Boolean(hash) });
  const mined = receipt.data?.blockNumber;
  const confirmations = mined !== undefined && block !== undefined && block >= mined ? Number(block - mined + 1n) : 0;
  return { receipt, confirmations };
}
