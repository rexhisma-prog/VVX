import { bsc, bscTestnet as bscTestnetBase } from "viem/chains";
import type { Chain } from "viem";

/**
 * Local testing only: a Hardhat node started with chain ID 97 has no Multicall3
 * contract, so batched reads must be disabled. Never needed on the real testnet.
 */
const DISABLE_MULTICALL = import.meta.env.VITE_DISABLE_MULTICALL === "true";
export const bscTestnet: Chain = DISABLE_MULTICALL
  ? { ...bscTestnetBase, contracts: { ...bscTestnetBase.contracts, multicall3: undefined } }
  : bscTestnetBase;

export const MAINNET_ENABLED = import.meta.env.VITE_ENABLE_MAINNET === "true";

export const TESTNET_RPC = import.meta.env.VITE_BSC_TESTNET_RPC_URL || "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
export const MAINNET_RPC = import.meta.env.VITE_BSC_MAINNET_RPC_URL || "https://bsc-dataseed.bnbchain.org";

/** Testnet first: it is the default network for the app. */
export const SUPPORTED_CHAINS: readonly [Chain, ...Chain[]] = MAINNET_ENABLED ? [bscTestnet, bsc] : [bscTestnet];

export const DEFAULT_CHAIN = bscTestnet;

export const LOG_CHUNK_SIZE = BigInt(Number(import.meta.env.VITE_LOG_CHUNK_SIZE) || 5000);
export const LOG_MAX_SCAN_BLOCKS = BigInt(Number(import.meta.env.VITE_LOG_MAX_SCAN_BLOCKS) || 100_000);

export interface ChainMeta {
  id: number;
  label: string;
  short: string;
  isTestnet: boolean;
  explorer: string;
  faucet?: string;
}

export const CHAIN_META: Record<number, ChainMeta> = {
  97: {
    id: 97,
    label: "BNB Smart Chain Testnet",
    short: "BSC Testnet",
    isTestnet: true,
    explorer: "https://testnet.bscscan.com",
    faucet: "https://www.bnbchain.org/en/testnet-faucet",
  },
  56: {
    id: 56,
    label: "BNB Smart Chain Mainnet",
    short: "BSC Mainnet",
    isTestnet: false,
    explorer: "https://bscscan.com",
  },
};

export function isSupportedChain(id: number | undefined): boolean {
  return id !== undefined && SUPPORTED_CHAINS.some((c) => c.id === id);
}

export function explorerTx(chainId: number, hash: string) {
  return `${CHAIN_META[chainId]?.explorer ?? CHAIN_META[97].explorer}/tx/${hash}`;
}
export function explorerAddress(chainId: number, address: string) {
  return `${CHAIN_META[chainId]?.explorer ?? CHAIN_META[97].explorer}/address/${address}`;
}
export function explorerToken(chainId: number, address: string) {
  return `${CHAIN_META[chainId]?.explorer ?? CHAIN_META[97].explorer}/token/${address}`;
}

/**
 * Symbols of existing, well-known assets. On mainnet the app refuses to deploy a
 * token with one of these symbols, so a private token can never be passed off as
 * the real asset in wallets that only display the symbol.
 */
export const RESERVED_MAINNET_SYMBOLS = [
  "USDT", "USDC", "BUSD", "DAI", "FDUSD", "TUSD", "USDD", "USDE", "PYUSD",
  "BNB", "WBNB", "ETH", "WETH", "BTC", "BTCB", "WBTC", "CAKE",
];
