/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WALLETCONNECT_PROJECT_ID?: string;
  readonly VITE_BSC_TESTNET_RPC_URL?: string;
  readonly VITE_BSC_MAINNET_RPC_URL?: string;
  readonly VITE_ENABLE_MAINNET?: string;
  readonly VITE_LOG_CHUNK_SIZE?: string;
  readonly VITE_LOG_MAX_SCAN_BLOCKS?: string;
  readonly VITE_DISABLE_MULTICALL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
