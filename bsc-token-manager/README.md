# BSC Token Manager

A personal dashboard for creating and managing **privately created BEP-20 test tokens** on BNB Smart Chain.
Built with React 19, TypeScript, Tailwind CSS 4, wagmi/viem, Hardhat and OpenZeppelin.

> ⚠️ **Tokens made with this app are NOT official Tether USDT** (or any other stablecoin). They aren't backed
> by any asset and have no monetary value. Every deployed contract carries this statement on-chain in
> `DISCLAIMER()` and `IS_PRIVATE_TOKEN()`. Never present these tokens as real USDT.

```
bsc-token-manager/
├── contracts/            Hardhat project (Solidity, tests, deploy & verify scripts)
│   ├── contracts/PrivateToken.sol
│   ├── test/PrivateToken.test.ts
│   └── scripts/{deploy,export-artifact}.ts
└── web/                  Vite + React + TypeScript + Tailwind dApp
    └── src/
        ├── config/       chains (97 default, 56 opt-in), wagmi connectors
        ├── contracts/    PrivateToken.json  (ABI + bytecode exported from Hardhat)
        ├── hooks/        on-chain reads: token info, Transfer logs, confirmations
        ├── components/   wallet modal, network switcher, tx status, UI kit
        └── pages/        Dashboard, CreateToken, ManageToken
```

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | Tokens created, live `balanceOf` balance, contract address, RPC/network status (block, gas price, latency), recent on-chain transfers, wallet status |
| **Token creator** | Name, symbol, initial supply, decimals (0–18) → a confirmation screen with network, chain ID, deployer, parameters, estimated gas and BNB fee, plus an acknowledgement checkbox → you sign in your wallet → the tx is tracked live, then you can copy the contract address and see the verify command |
| **Wallets** | MetaMask (injected), Trust Wallet through WalletConnect (QR), any EIP-6963 or in-app dApp browser wallet, network switching |
| **Management** | Token info read from the chain, transfers with a review step, live confirmation counter (up to 12), transfer history from `Transfer` event logs, import of any ERC-20 by address |

No balance, transfer or transaction in the UI is simulated. All of it is read from the RPC node. `localStorage` holds only
the list of token addresses you deployed or imported, so the dashboard knows which ones to show.

## Smart contract

`PrivateToken.sol` = OpenZeppelin `ERC20` + `Ownable2Step`:

- The whole initial supply is minted **once, in the constructor, to the deployer**.
- There is **no `mint` function**, so the supply can never grow after deployment.
- There is **no function that lets the owner move, freeze or burn anyone's balance**. Ownership grants no
  power over balances. It uses a two-step transfer and can be renounced.
- Inputs are validated: decimals ≤ 18, supply > 0, non-empty name and symbol, overflow checks.
- An immutable on-chain `DISCLAIMER` says it is not official USDT.

The 20 tests cover minting, events, the disclaimer, custom decimals, input validation, overflow, transfer and allowance edge cases,
ownership, and an **ABI allow-list test**. That test fails if any function beyond standard ERC-20, ownership and read-only metadata is ever added.

## Quick start (BNB Testnet, chain ID 97)

Prerequisites: Node 20+ and MetaMask or Trust Wallet. Get test BNB from the [faucet](https://www.bnbchain.org/en/testnet-faucet).

```bash
# 1. Contracts: install, compile, test, and export the ABI/bytecode to the web app
cd contracts
npm install
npm test
npm run export          # writes web/src/contracts/PrivateToken.json (already committed)

# 2. Web app
cd ../web
npm install
cp .env.example .env    # add VITE_WALLETCONNECT_PROJECT_ID for Trust Wallet QR
npm run dev             # http://localhost:5173
```

Then:

1. Click **Connect wallet**, choose MetaMask or Trust Wallet / WalletConnect, and switch to **BSC Testnet (97)**.
2. Go to **Token Creator**. The defaults are `USDT` / `USDT` / `2000` / `18`.
3. Click **Review deployment**, check the network, chain ID, parameters and fee, tick the acknowledgement, then click **Sign & deploy**.
4. Approve in your wallet. When the transaction is mined, copy the contract address. The token is now selected on the dashboard.
5. Use **Manage Tokens** to transfer and to watch confirmations and history.

To add the token to MetaMask, use *Import tokens* and paste the contract address.

### Production build

```bash
cd web && npm run build   # static files in web/dist — host on any static host (Vercel, Netlify, IPFS, S3…)
```

## Verifying source code on BscScan

1. Get an Etherscan **API v2** key at etherscan.io. One key works for BscScan, both mainnet and testnet.
2. Put it in `contracts/.env` as `ETHERSCAN_API_KEY=...`.
3. Run the command shown in the app after deployment, for example:

```bash
cd contracts
npx hardhat verify --network bscTestnet 0xYourToken "USDT" "USDT" 2000 18
```

Compiler settings: `v0.8.28+commit.7893614a`, optimizer on (200 runs), EVM `cancun`. The project compiles with the pinned
`solc` npm package, which produces byte-identical output to the native compiler.

## CLI deployment (optional)

The web UI is the main path. A wallet signs, and no key ever touches the app. To deploy from the terminal instead:

```bash
cd contracts
cp .env.example .env   # DEPLOYER_PRIVATE_KEY = a dedicated, low-value TESTNET key
npm run deploy:testnet # prints the summary + estimated fee, then waits for you to type "deploy"
```

## Mainnet (chain ID 56): explicit opt-in only

Mainnet is **off by default**. It takes three separate, deliberate steps:

1. **Web:** set `VITE_ENABLE_MAINNET=true` and rebuild. Otherwise the network doesn't exist in the app.
2. **Web:** in the confirmation dialog, type `DEPLOY TO MAINNET` exactly.
3. **CLI:** `CONFIRM_MAINNET_DEPLOY=I_UNDERSTAND` plus the typed `deploy` prompt.

**Impersonation guard:** on mainnet the app and the CLI both refuse to deploy with symbols of existing major assets
(`USDT`, `USDC`, `BUSD`, `DAI`, `FDUSD`, `BNB`, `WBNB`, `ETH`, `BTCB`, …). Names containing "Tether" are always rejected.
Wallets and DEXs show only the symbol, so a mainnet token called "USDT" would look like real Tether no matter
what the contract's disclaimer says. Use a distinct symbol (for example `MYTEST`) on mainnet.

## Security model

- **No private keys or seed phrases in the frontend.** The app never asks for them. `.env` files are git-ignored.
  Only public `VITE_*` values (RPC URLs, WalletConnect project ID) go into the browser bundle.
- **Every transaction is signed in your wallet**: deploys and transfers both. The app shows a review screen first,
  and your wallet shows the final transaction.
- **You confirm before paying gas.** Network, chain ID, deployer, parameters, gas estimate and fee are shown, and there is a balance check.
- **The correct chain and address are always shown.** Wrong-network banner, chain ID next to every address, BscScan links.

## Local end-to-end testing

You can test the UI against a local node that pretends to be chain 97:

```bash
cd contracts && npm run node:local97          # Hardhat node with chainId 97
cd web && VITE_BSC_TESTNET_RPC_URL=http://127.0.0.1:8545 VITE_DISABLE_MULTICALL=true npm run dev
```

Point MetaMask at `http://127.0.0.1:8545` (chain 97) and import one of the Hardhat test accounts.
This setup is **for local testing only**: those keys are public.

## Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| `web/.env` | `VITE_WALLETCONNECT_PROJECT_ID` | Enables Trust Wallet / WalletConnect QR ([cloud.reown.com](https://cloud.reown.com)) |
| | `VITE_BSC_TESTNET_RPC_URL`, `VITE_BSC_MAINNET_RPC_URL` | RPC endpoints (public fallbacks built in) |
| | `VITE_ENABLE_MAINNET` | `true` to expose chain 56 (default `false`) |
| | `VITE_LOG_CHUNK_SIZE`, `VITE_LOG_MAX_SCAN_BLOCKS` | `eth_getLogs` paging for history |
| | `VITE_DISABLE_MULTICALL` | Local Hardhat testing only |
| `contracts/.env` | `DEPLOYER_PRIVATE_KEY` | CLI deploys only. Optional |
| | `ETHERSCAN_API_KEY` | BscScan verification |
| | `TOKEN_*`, `CONFIRM_MAINNET_DEPLOY` | CLI deploy parameters and the mainnet gate |

## Notes and limits

- Public BSC RPCs cap `eth_getLogs` ranges. History for tokens deployed in the app is scanned from their deployment block.
  For imported tokens the app scans the last `VITE_LOG_MAX_SCAN_BLOCKS` blocks and links to BscScan for older history.
- "Tokens created" counts deployments recorded in this browser. Clearing site data resets that list, but nothing on-chain changes.
