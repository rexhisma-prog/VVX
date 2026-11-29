import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { getAddress, isAddress, parseUnits, type Address, type Hash } from "viem";
import { useAppState } from "../state";
import { useRegistry } from "../hooks/useRegistry";
import { useTokenInfo } from "../hooks/useTokenInfo";
import { registry } from "../lib/registry";
import { erc20Abi } from "../lib/contract";
import { CHAIN_META, explorerAddress, explorerToken, isSupportedChain } from "../config/chains";
import { errorMessage, formatToken, shortAddress } from "../lib/format";
import { Badge, Card, CopyButton, EmptyState, ExternalLink, Modal, PrivateTokenNotice, Row } from "../components/ui";
import { TransferList } from "../components/TransferList";
import { TxStatus } from "../components/TxStatus";
import { WalletButton } from "../components/WalletButton";
import { VerifyCommand } from "./CreateToken";
import { IconCoins, IconSpinner, IconArrowUpRight } from "../components/Icons";

export default function ManageToken() {
  const { chainId, selected, select, setTab } = useAppState();
  const { address } = useAccount();
  const tokens = useRegistry(chainId);
  const tracked = tokens.find((t) => t.address === selected);
  const info = useTokenInfo(chainId, selected, address);

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label text-emerald-400/80">Token management</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">Manage your tokens</h2>
          <p className="mt-1 text-sm text-zinc-500">Inspect contracts, transfer tokens and follow confirmations on-chain.</p>
        </div>
        {tokens.length > 0 && (
          <select
            className="input sm:w-80"
            value={selected ?? ""}
            onChange={(e) => select(e.target.value as Address)}
            aria-label="Select token"
          >
            {tokens.map((t) => (
              <option key={t.address} value={t.address}>
                {t.symbol} — {shortAddress(t.address)}
              </option>
            ))}
          </select>
        )}
      </div>

      <ImportToken />

      {!selected ? (
        <Card>
          <EmptyState icon={<IconCoins />} title="No tokens on this network">
            <button className="mt-2 text-emerald-400 hover:text-emerald-300" onClick={() => setTab("create")}>
              Deploy a token →
            </button>{" "}
            or import an existing contract address above.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="space-y-6 xl:col-span-2">
            <Card
              title="Token information"
              delay={60}
              action={info.isPrivateToken ? <Badge tone="amber">Private token</Badge> : info.isErc20 ? <Badge tone="sky">ERC-20</Badge> : null}
            >
              {info.isLoading ? (
                <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-6" />)}</div>
              ) : !info.isErc20 ? (
                <p className="text-sm text-red-300">This address does not respond as an ERC-20 token on {CHAIN_META[chainId].label}.</p>
              ) : (
                <>
                  <Row label="Name">{info.name}</Row>
                  <Row label="Symbol">{info.symbol}</Row>
                  <Row label="Decimals">{info.decimals}</Row>
                  <Row label="Total supply">{formatToken(info.totalSupply, info.decimals)}</Row>
                  <Row label="Your balance">
                    {address ? (
                      <span className="font-semibold text-emerald-300">{formatToken(info.balance, info.decimals, 6)} {info.symbol}</span>
                    ) : (
                      "Connect wallet"
                    )}
                  </Row>
                  {info.owner && (
                    <Row label="Owner">
                      <a className="mono hover:text-emerald-300" href={explorerAddress(chainId, info.owner)} target="_blank" rel="noopener noreferrer">
                        {shortAddress(info.owner)}
                      </a>
                      {address && info.owner.toLowerCase() === address.toLowerCase() && <span className="ml-2 text-xs text-emerald-400">(you)</span>}
                    </Row>
                  )}
                  <Row label="Contract">
                    <span className="flex items-center gap-1 sm:justify-end">
                      <a className="mono hover:text-emerald-300" href={explorerToken(chainId, selected)} target="_blank" rel="noopener noreferrer">
                        {shortAddress(selected, 6)}
                      </a>
                      <CopyButton value={selected} />
                    </span>
                  </Row>
                  <Row label="Network">{CHAIN_META[chainId].label} ({chainId})</Row>
                  {tracked?.txHash && (
                    <Row label="Deploy tx">
                      <ExternalLink href={`${CHAIN_META[chainId].explorer}/tx/${tracked.txHash}`} className="mono text-xs">
                        {shortAddress(tracked.txHash, 6)}
                      </ExternalLink>
                    </Row>
                  )}
                  {info.disclaimer && (
                    <div className="mt-4 rounded-xl border border-white/[0.06] bg-ink-900 p-3 text-xs text-zinc-400">
                      <div className="label mb-1">On-chain DISCLAIMER()</div>“{info.disclaimer}”
                    </div>
                  )}
                  <div className="mt-4">
                    <PrivateTokenNotice compact />
                  </div>
                  {tracked?.source === "deployed" && tracked.initialSupply && (
                    <div className="mt-4">
                      <div className="label mb-1.5">Verify on BscScan</div>
                      <VerifyCommand
                        chainId={chainId}
                        address={selected}
                        form={{ name: tracked.name, symbol: tracked.symbol, supply: tracked.initialSupply, decimals: tracked.decimals }}
                      />
                    </div>
                  )}
                  <button
                    className="mt-4 text-xs text-zinc-600 hover:text-red-300"
                    onClick={() => {
                      registry.remove(chainId, selected);
                      select(undefined);
                    }}
                  >
                    Remove from this dashboard (does not affect the blockchain)
                  </button>
                </>
              )}
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-3">
            <TransferCard token={selected} decimals={info.decimals} symbol={info.symbol} balance={info.balance} onDone={() => info.refetch()} />
            <Card title="Transaction history" subtitle={address ? "Transfers to and from your wallet" : "All transfers"} delay={120}>
              <TransferList
                chainId={chainId}
                token={selected}
                account={address}
                decimals={info.decimals}
                symbol={info.symbol}
                fromBlock={tracked?.deployBlock ? BigInt(tracked.deployBlock) : undefined}
                limit={50}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function TransferCard({ token, decimals, symbol, balance, onDone }: {
  token: Address;
  decimals?: number;
  symbol?: string;
  balance?: bigint;
  onDone: () => void;
}) {
  const { chainId } = useAppState();
  const { address, isConnected, chainId: walletChain } = useAccount();
  const write = useWriteContract();
  const queryClient = useQueryClient();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const [txs, setTxs] = useState<{ hash: Hash; to: Address; amount: string }[]>([]);

  let parsed: bigint | null = null;
  let amountError = "";
  if (amount) {
    try {
      parsed = decimals === undefined ? null : parseUnits(amount, decimals);
      if (parsed !== null && parsed <= 0n) amountError = "Amount must be greater than 0.";
      else if (parsed !== null && balance !== undefined && parsed > balance) amountError = "Exceeds your balance.";
    } catch {
      amountError = `Invalid amount (max ${decimals} decimals).`;
    }
  }
  const toError = to && !isAddress(to) ? "Invalid address." : to && address && to.toLowerCase() === address.toLowerCase() ? "That is your own address." : "";
  const toErrorBlocking = to && !isAddress(to) ? "Invalid address." : "";
  const ok = isAddress(to) && parsed !== null && !amountError && !toErrorBlocking;
  const rightChain = isSupportedChain(walletChain) && walletChain === chainId;

  async function send() {
    if (!ok || parsed === null) return;
    try {
      const hash = await write.writeContractAsync({
        address: token,
        abi: erc20Abi,
        functionName: "transfer",
        args: [getAddress(to), parsed],
        chainId,
      });
      setTxs((t) => [{ hash, to: getAddress(to), amount }, ...t].slice(0, 5));
      setReview(false);
      setAmount("");
      // Refresh balances + history once the tx has had time to be mined.
      setTimeout(() => {
        onDone();
        queryClient.invalidateQueries({ queryKey: ["transfers"] });
      }, 4000);
    } catch {
      /* shown below */
    }
  }

  return (
    <Card title="Transfer tokens" subtitle="Send to any BSC wallet. Signed in your wallet." delay={80}>
      {!isConnected ? (
        <div className="flex flex-col items-start gap-3 text-sm text-zinc-500">
          Connect a wallet to send tokens.
          <WalletButton />
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) {
              write.reset();
              setReview(true);
            }
          }}
        >
          <label className="block">
            <span className="label mb-1.5 block">Recipient address</span>
            <input className="input mono" value={to} onChange={(e) => setTo(e.target.value.trim())} placeholder="0x…" spellCheck={false} />
            {toError && <span className={`mt-1.5 block text-xs ${toErrorBlocking ? "text-red-400" : "text-amber-400"}`}>{toError}</span>}
          </label>
          <label className="block">
            <span className="label mb-1.5 flex justify-between">
              <span>Amount</span>
              <span className="normal-case tracking-normal text-zinc-500">
                Balance: {formatToken(balance, decimals, 6)} {symbol}
              </span>
            </span>
            <div className="relative">
              <input
                className="input pr-20"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                placeholder="0.0"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                onClick={() => balance !== undefined && decimals !== undefined && setAmount(formatToken(balance, decimals, decimals).replace(/,/g, ""))}
              >
                MAX
              </button>
            </div>
            {amountError && <span className="mt-1.5 block text-xs text-red-400">{amountError}</span>}
          </label>
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={!ok || !rightChain}>
            <IconArrowUpRight /> Review transfer
          </button>
          {!rightChain && <p className="text-xs text-red-300">Switch your wallet to {CHAIN_META[chainId].label} first.</p>}
        </form>
      )}

      {txs.length > 0 && (
        <div className="mt-5 space-y-3 border-t border-white/[0.05] pt-5">
          <div className="label">Your transfers this session</div>
          {txs.map((t) => (
            <div key={t.hash}>
              <div className="mb-1.5 text-xs text-zinc-500">
                {t.amount} {symbol} → <span className="mono">{shortAddress(t.to)}</span>
              </div>
              <TxStatus chainId={chainId} hash={t.hash} label="Transfer" />
            </div>
          ))}
        </div>
      )}

      <Modal open={review} onClose={() => !write.isPending && setReview(false)} title="Confirm transfer">
        <div className="space-y-4">
          <div className="rounded-xl border border-white/[0.06] bg-ink-900 px-4">
            <Row label="Network">{CHAIN_META[chainId].label} ({chainId})</Row>
            <Row label="Token">{symbol} <span className="mono text-xs text-zinc-500">{shortAddress(token)}</span></Row>
            <Row label="From"><span className="mono">{shortAddress(address, 6)}</span></Row>
            <Row label="To"><span className="mono break-all">{isAddress(to) ? getAddress(to) : to}</span></Row>
            <Row label="Amount"><span className="font-semibold text-emerald-300">{amount} {symbol}</span></Row>
          </div>
          <p className="text-xs text-zinc-500">Blockchain transfers are irreversible. Double-check the recipient address.</p>
          {write.error && <p className="text-sm text-red-300">{errorMessage(write.error)}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className="btn-ghost" onClick={() => setReview(false)} disabled={write.isPending}>Cancel</button>
            <button className="btn-primary" onClick={send} disabled={write.isPending}>
              {write.isPending ? (<><IconSpinner /> Confirm in wallet…</>) : "Sign & send"}
            </button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}

function ImportToken() {
  const { chainId, select } = useAppState();
  const client = usePublicClient({ chainId });
  const [open, setOpen] = useState(false);
  const [addr, setAddr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function doImport() {
    setError("");
    if (!isAddress(addr)) return setError("Enter a valid contract address.");
    if (!client) return;
    setBusy(true);
    try {
      const address = getAddress(addr);
      const code = await client.getCode({ address });
      if (!code || code === "0x") throw new Error(`No contract at this address on ${CHAIN_META[chainId].label}.`);
      const [name, symbol, decimals] = await Promise.all([
        client.readContract({ address, abi: erc20Abi, functionName: "name" }),
        client.readContract({ address, abi: erc20Abi, functionName: "symbol" }),
        client.readContract({ address, abi: erc20Abi, functionName: "decimals" }),
      ]);
      registry.upsert({ address, chainId, name, symbol, decimals, createdAt: Date.now(), source: "imported" });
      select(address);
      setAddr("");
      setOpen(false);
    } catch (e) {
      setError(errorMessage(e).includes("No contract") ? errorMessage(e) : "Not a readable ERC-20 token: " + errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="btn-ghost text-xs !py-1.5" onClick={() => setOpen(true)}>
        + Import existing token by address
      </button>
    );
  }
  return (
    <Card title="Import a token" subtitle={`Track an ERC-20 contract on ${CHAIN_META[chainId].label}`}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input mono" placeholder="0x… contract address" value={addr} onChange={(e) => setAddr(e.target.value.trim())} spellCheck={false} />
        <button className="btn-primary" onClick={doImport} disabled={busy}>
          {busy && <IconSpinner />} Import
        </button>
        <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
    </Card>
  );
}
