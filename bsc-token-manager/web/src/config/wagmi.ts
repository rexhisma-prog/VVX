import { createConfig, http, fallback } from "wagmi";
import { bsc } from "viem/chains";
import { injected, walletConnect } from "wagmi/connectors";
import { MAINNET_RPC, SUPPORTED_CHAINS, TESTNET_RPC, bscTestnet } from "./chains";

export const WALLETCONNECT_PROJECT_ID = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "";

const connectors = [
  injected({ target: "metaMask" }),
  // Generic injected provider: Trust Wallet extension, Trust Wallet / other
  // in-app dApp browsers, Brave, etc.
  injected(),
  ...(WALLETCONNECT_PROJECT_ID
    ? [
        walletConnect({
          projectId: WALLETCONNECT_PROJECT_ID,
          showQrModal: true,
          metadata: {
            name: "BSC Token Manager",
            description: "Personal dashboard for privately created BEP-20 test tokens",
            url: typeof window !== "undefined" ? window.location.origin : "https://localhost",
            icons: [],
          },
          qrModalOptions: { themeMode: "dark" },
        }),
      ]
    : []),
];

export const wagmiConfig = createConfig({
  chains: SUPPORTED_CHAINS,
  connectors,
  multiInjectedProviderDiscovery: true,
  transports: {
    [bscTestnet.id]: fallback([
      http(TESTNET_RPC),
      http("https://data-seed-prebsc-2-s1.bnbchain.org:8545"),
      http("https://bsc-testnet-rpc.publicnode.com"),
    ]),
    [bsc.id]: fallback([http(MAINNET_RPC), http("https://bsc-rpc.publicnode.com")]),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
