import { useReadContracts } from "wagmi";
import type { Address } from "viem";
import { erc20Abi, privateTokenExtrasAbi } from "../lib/contract";

/** Reads token metadata + balances live from chain. */
export function useTokenInfo(chainId: number, token?: Address, account?: Address) {
  const enabled = Boolean(token);
  const base = { address: token, chainId } as const;
  const q = useReadContracts({
    allowFailure: true,
    contracts: [
      { ...base, abi: erc20Abi, functionName: "name" },
      { ...base, abi: erc20Abi, functionName: "symbol" },
      { ...base, abi: erc20Abi, functionName: "decimals" },
      { ...base, abi: erc20Abi, functionName: "totalSupply" },
      { ...base, abi: erc20Abi, functionName: "balanceOf", args: [account ?? "0x0000000000000000000000000000000000000000"] },
      { ...base, abi: privateTokenExtrasAbi, functionName: "owner" },
      { ...base, abi: privateTokenExtrasAbi, functionName: "DISCLAIMER" },
      { ...base, abi: privateTokenExtrasAbi, functionName: "IS_PRIVATE_TOKEN" },
    ],
    query: { enabled, refetchInterval: 12_000 },
  });

  const r = q.data;
  return {
    ...q,
    name: r?.[0]?.result as string | undefined,
    symbol: r?.[1]?.result as string | undefined,
    decimals: r?.[2]?.result as number | undefined,
    totalSupply: r?.[3]?.result as bigint | undefined,
    balance: account ? (r?.[4]?.result as bigint | undefined) : undefined,
    owner: r?.[5]?.result as Address | undefined,
    disclaimer: r?.[6]?.result as string | undefined,
    isPrivateToken: (r?.[7]?.result as boolean | undefined) === true,
    isErc20: r?.[2]?.status === "success" && r?.[3]?.status === "success",
  };
}
