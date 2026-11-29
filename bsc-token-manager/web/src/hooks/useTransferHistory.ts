import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { parseAbiItem, type Address, type Hash } from "viem";
import { LOG_CHUNK_SIZE, LOG_MAX_SCAN_BLOCKS } from "../config/chains";

const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

export interface TransferLog {
  hash: Hash;
  blockNumber: bigint;
  logIndex: number;
  from: Address;
  to: Address;
  value: bigint;
}

/**
 * Scans real Transfer events for a token straight from the RPC node, in
 * chunks (public BSC nodes cap the eth_getLogs block range). If `account` is
 * given only transfers to/from it are returned.
 */
export function useTransferHistory(opts: {
  chainId: number;
  token?: Address;
  account?: Address;
  fromBlock?: bigint;
  limit?: number;
}) {
  const { chainId, token, account, fromBlock, limit = 50 } = opts;
  const client = usePublicClient({ chainId });

  return useQuery({
    queryKey: ["transfers", chainId, token, account, fromBlock?.toString(), limit],
    enabled: Boolean(client && token),
    refetchInterval: 20_000,
    queryFn: async () => {
      if (!client || !token) return { logs: [] as TransferLog[], scannedFrom: 0n, latest: 0n, truncated: false };
      const latest = await client.getBlockNumber();
      const floor = latest > LOG_MAX_SCAN_BLOCKS ? latest - LOG_MAX_SCAN_BLOCKS : 0n;
      const start = fromBlock !== undefined && fromBlock > floor ? fromBlock : floor;
      const truncated = fromBlock === undefined ? start > 0n : fromBlock < floor;

      const out: TransferLog[] = [];
      // Walk backwards from the newest block so recent activity shows first.
      let hi = latest;
      while (hi >= start && out.length < limit) {
        const lo = hi - LOG_CHUNK_SIZE + 1n > start ? hi - LOG_CHUNK_SIZE + 1n : start;
        const ranges = account
          ? [
              client.getLogs({ address: token, event: transferEvent, args: { from: account }, fromBlock: lo, toBlock: hi }),
              client.getLogs({ address: token, event: transferEvent, args: { to: account }, fromBlock: lo, toBlock: hi }),
            ]
          : [client.getLogs({ address: token, event: transferEvent, fromBlock: lo, toBlock: hi })];
        const results = (await Promise.all(ranges)).flat();
        const seen = new Set(out.map((l) => `${l.hash}:${l.logIndex}`));
        for (const l of results) {
          const key = `${l.transactionHash}:${l.logIndex}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            hash: l.transactionHash!,
            blockNumber: l.blockNumber!,
            logIndex: l.logIndex!,
            from: l.args.from!,
            to: l.args.to!,
            value: l.args.value!,
          });
        }
        if (lo === 0n) break;
        hi = lo - 1n;
      }
      out.sort((a, b) => (a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber > b.blockNumber ? -1 : 1));
      return { logs: out.slice(0, limit), scannedFrom: start, latest, truncated };
    },
  });
}
