import { useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, type Connector } from "wagmi";
import { formatToken, shortAddress, errorMessage } from "../lib/format";
import { WALLETCONNECT_PROJECT_ID } from "../config/wagmi";
import { CopyButton, Modal } from "./ui";
import { IconQr, IconSpinner, IconWallet } from "./Icons";

function connectorLabel(c: Connector) {
  if (c.type === "walletConnect") return { name: "Trust Wallet / WalletConnect", desc: "Scan a QR code with Trust Wallet or any mobile wallet" };
  if (c.id === "metaMask" || c.name === "MetaMask") return { name: "MetaMask", desc: "Browser extension or MetaMask mobile browser" };
  if (c.id === "injected") return { name: "Browser Wallet", desc: "Trust Wallet extension or in-app dApp browser" };
  return { name: c.name, desc: "Detected browser wallet" };
}

export function WalletButton() {
  const { address, isConnected, connector, chainId } = useAccount();
  const { connectors, connect, isPending, variables, error, reset } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: bnb } = useBalance({ address, chainId, query: { enabled: Boolean(address), refetchInterval: 15_000 } });
  const [open, setOpen] = useState(false);

  // De-duplicate: EIP-6963 discovered wallets + our explicit connectors.
  const seen = new Set<string>();
  const list = connectors.filter((c) => {
    const k = c.type === "walletConnect" ? "wc" : c.name.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  if (isConnected && address) {
    return (
      <>
        <button onClick={() => setOpen(true)} className="btn-ghost !px-3 !py-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400" />
          <span className="mono">{shortAddress(address)}</span>
          <span className="hidden text-zinc-500 md:inline">· {formatToken(bnb?.value, 18, 4)} BNB</span>
        </button>
        <Modal open={open} onClose={() => setOpen(false)} title="Connected wallet">
          <div className="space-y-4">
            <div className="rounded-xl border border-white/[0.06] bg-ink-900 p-4">
              <div className="label mb-2">Address</div>
              <div className="flex items-center justify-between gap-2">
                <span className="mono break-all text-zinc-100">{address}</span>
                <CopyButton value={address} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="label mb-1">Wallet</div>
                  <div className="text-zinc-200">{connector?.name}</div>
                </div>
                <div>
                  <div className="label mb-1">BNB balance</div>
                  <div className="text-zinc-200">{formatToken(bnb?.value, 18, 6)}</div>
                </div>
              </div>
            </div>
            <button
              className="btn-danger w-full"
              onClick={() => {
                disconnect();
                setOpen(false);
              }}
            >
              Disconnect
            </button>
          </div>
        </Modal>
      </>
    );
  }

  return (
    <>
      <button onClick={() => { reset(); setOpen(true); }} className="btn-primary !py-2">
        <IconWallet /> Connect wallet
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Connect a wallet">
        <div className="space-y-2.5">
          {list.map((c) => {
            const l = connectorLabel(c);
            const pending = isPending && variables?.connector === c;
            return (
              <button
                key={c.uid}
                disabled={isPending}
                onClick={() =>
                  connect(
                    { connector: c },
                    { onSuccess: () => setOpen(false) },
                  )
                }
                className="flex w-full items-center gap-3.5 rounded-xl border border-white/[0.06] bg-ink-900 p-3.5 text-left transition hover:border-emerald-500/40 hover:bg-emerald-500/[0.04] disabled:opacity-50"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-700 text-emerald-400">
                  {c.icon ? <img src={c.icon} alt="" className="h-6 w-6" /> : c.type === "walletConnect" ? <IconQr /> : <IconWallet />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-zinc-100">{l.name}</span>
                  <span className="block truncate text-xs text-zinc-500">{l.desc}</span>
                </span>
                {pending && <IconSpinner className="text-emerald-400" />}
              </button>
            );
          })}
          {!WALLETCONNECT_PROJECT_ID && (
            <div className="rounded-xl border border-white/[0.06] bg-ink-900 p-3.5 text-xs text-zinc-500">
              <span className="font-medium text-zinc-300">Trust Wallet via WalletConnect is disabled.</span> Set{" "}
              <code className="text-emerald-300">VITE_WALLETCONNECT_PROJECT_ID</code> in <code>web/.env</code> to enable it.
              Inside the Trust Wallet app's dApp browser, use “Browser Wallet”.
            </div>
          )}
          {error && <p className="pt-1 text-sm text-red-400">{errorMessage(error)}</p>}
          <p className="pt-2 text-center text-xs text-zinc-600">
            This app never asks for your seed phrase or private key. Every transaction is signed in your wallet.
          </p>
        </div>
      </Modal>
    </>
  );
}
