import { useEffect, useState } from "react";
import { useAccount, useBalance, useBlockNumber, useGasPrice, usePublicClient } from "wagmi";
import { formatGwei } from "viem";
import { useAppState } from "../state";
import { useRegistry } from "../hooks/useRegistry";
import { useTokenInfo } from "../hooks/useTokenInfo";
import { CHAIN_META, explorerAddress } from "../config/chains";
import { formatToken, shortAddress, timeAgo } from "../lib/format";
import { Badge, Card, CopyButton, EmptyState, ExternalLink, PrivateTokenNotice, Row, StatCard } from "../components/ui";
import { TransferList } from "../components/TransferList";
import { IconCoins, IconGlobe, IconPlus, IconShield, IconWallet, IconArrowRight } from "../components/Icons";
import { WalletButton } from "../components/WalletButton";

function useRpcLatency(chainId: number) {
  const client = usePublicClient({ chainId });
  const [ms, setMs] = useState<number | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const ping = async () => {
      if (!client) return;
      const t = performance.now();
      try {
        const id = await client.getChainId();
        if (!alive) return;
        setMs(Math.round(performance.now() - t));
        setOk(id === chainId);
      } catch {
        if (alive) setOk(false);
      }
    };
    ping();
    const i = setInterval(ping, 15_000);
    return () => {
      alive = false;
      clearInterval(i);
    };
  }, [client, chainId]);
  return { ms, ok };
}

export default function Dashboard() {
  const { chainId, selected, select, setTab } = useAppState();
  const { address, isConnected, connector, chainId: walletChain } = useAccount();
  const tokens = useRegistry(chainId);
  const deployed = tokens.filter((t) => t.source === "deployed");
  const tracked = tokens.find((t) => t.address === selected);
  const info = useTokenInfo(chainId, selected, address);
  const { data: block } = useBlockNumber({ chainId, watch: true });
  const { data: gas } = useGasPrice({ chainId, query: { refetchInterval: 15_000 } });
  const { data: bnb } = useBalance({ address, chainId, query: { enabled: Boolean(address) } });
  const rpc = useRpcLatency(chainId);
  const meta = CHAIN_META[chainId];

  return (
    <div className="space-y-6">
      <div className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label text-emerald-400/80">Overview</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Your private token dashboard
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Every balance and transaction below is read live from {meta.label}.
          </p>
        </div>
        <button className="btn-primary self-start sm:self-auto" onClick={() => setTab("create")}>
          <IconPlus /> Create token
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tokens created"
          icon={<IconCoins width={16} />}
          value={deployed.length}
          hint={`${tokens.length} tracked on ${meta.short}`}
          delay={0}
        />
        <StatCard
          label="Current token balance"
          icon={<IconWallet width={16} />}
          loading={Boolean(selected && address && info.isLoading)}
          value={
            !selected ? <span className="text-zinc-600">—</span> : !address ? <span className="text-base text-zinc-500">Connect wallet</span> : (
              <>
                {formatToken(info.balance, info.decimals, 2)} <span className="text-sm font-medium text-zinc-500">{info.symbol}</span>
              </>
            )
          }
          hint={selected ? `${info.name ?? tracked?.name ?? ""} · on-chain balanceOf()` : "No token selected"}
          delay={60}
        />
        <StatCard
          label="Contract address"
          icon={<IconShield width={16} />}
          value={
            selected ? (
              <span className="flex items-center gap-1">
                <a href={explorerAddress(chainId, selected)} target="_blank" rel="noopener noreferrer" className="mono !text-lg hover:text-emerald-300">
                  {shortAddress(selected)}
                </a>
                <CopyButton value={selected} />
              </span>
            ) : (
              <span className="text-zinc-600">—</span>
            )
          }
          hint={selected ? `${meta.short} · chain ${chainId}` : "Deploy a token to get one"}
          delay={120}
        />
        <StatCard
          label="Network status"
          icon={<IconGlobe width={16} />}
          value={
            <span className="flex items-center gap-2 text-lg">
              <Badge tone={rpc.ok === false ? "red" : rpc.ok ? (meta.isTestnet ? "emerald" : "amber") : "zinc"} pulse={rpc.ok === true}>
                {rpc.ok === false ? "RPC offline" : rpc.ok ? "Online" : "Checking"}
              </Badge>
              <span className="text-sm font-normal text-zinc-500">{rpc.ms !== null ? `${rpc.ms} ms` : ""}</span>
            </span>
          }
          hint={`#${block?.toString() ?? "…"} · ${gas ? `${Number(formatGwei(gas)).toFixed(2)} gwei` : "…"}`}
          delay={180}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card
            title="Recent transactions"
            subtitle={selected ? `Transfer events of ${info.symbol ?? "token"}${address ? " involving your wallet" : ""}` : undefined}
            delay={100}
            action={
              selected && (
                <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setTab("manage")}>
                  Manage <IconArrowRight width={14} />
                </button>
              )
            }
          >
            <TransferList
              chainId={chainId}
              token={selected}
              account={address}
              decimals={info.decimals}
              symbol={info.symbol}
              fromBlock={tracked?.deployBlock ? BigInt(tracked.deployBlock) : undefined}
              limit={8}
            />
          </Card>

          <Card title="Your tokens" subtitle={`Deployed or imported on ${meta.label}`} delay={160}>
            {tokens.length === 0 ? (
              <EmptyState icon={<IconCoins />} title="No tokens yet">
                <button className="mt-2 text-emerald-400 hover:text-emerald-300" onClick={() => setTab("create")}>
                  Create your first token →
                </button>
              </EmptyState>
            ) : (
              <ul className="space-y-2">
                {tokens.map((t) => (
                  <li key={t.address}>
                    <button
                      onClick={() => select(t.address)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                        t.address === selected
                          ? "border-emerald-500/40 bg-emerald-500/[0.06]"
                          : "border-white/[0.05] bg-ink-900 hover:border-white/[0.12]"
                      }`}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500/25 to-emerald-700/10 font-display text-xs font-bold text-emerald-300">
                        {t.symbol.slice(0, 4)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium text-zinc-100">{t.name}</span>
                          <Badge tone={t.source === "deployed" ? "emerald" : "sky"}>{t.source}</Badge>
                        </span>
                        <span className="mono block truncate text-xs text-zinc-500">{t.address}</span>
                      </span>
                      <span className="hidden text-xs text-zinc-500 sm:block">{timeAgo(t.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Wallet" delay={140} action={<Badge tone={isConnected ? "emerald" : "zinc"} pulse={isConnected}>{isConnected ? "Connected" : "Not connected"}</Badge>}>
            {isConnected && address ? (
              <div>
                <Row label="Address">
                  <span className="flex items-center justify-end gap-1">
                    <span className="mono">{shortAddress(address, 6)}</span>
                    <CopyButton value={address} />
                  </span>
                </Row>
                <Row label="Wallet">{connector?.name}</Row>
                <Row label="Network">
                  {walletChain === chainId ? `${meta.short} (${chainId})` : <span className="text-red-300">Unsupported ({walletChain})</span>}
                </Row>
                <Row label="BNB balance">{formatToken(bnb?.value, 18, 5)} BNB</Row>
                {meta.isTestnet && bnb && bnb.value === 0n && meta.faucet && (
                  <p className="mt-3 text-xs text-zinc-500">
                    You need testnet BNB for gas. <ExternalLink href={meta.faucet}>Open faucet</ExternalLink>
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4 text-sm text-zinc-500">
                <p>Connect MetaMask or Trust Wallet to deploy tokens, view balances and send transfers.</p>
                <WalletButton />
              </div>
            )}
          </Card>

          {selected && (
            <Card title="Selected token" delay={200}>
              <Row label="Name">{info.name ?? "…"}</Row>
              <Row label="Symbol">{info.symbol ?? "…"}</Row>
              <Row label="Total supply">{formatToken(info.totalSupply, info.decimals)}</Row>
              <Row label="Decimals">{info.decimals ?? "…"}</Row>
              <div className="mt-4">
                <PrivateTokenNotice compact />
              </div>
            </Card>
          )}

          <Card title="Security" delay={240}>
            <ul className="space-y-2.5 text-sm text-zinc-400">
              {[
                "No private keys or seed phrases — ever.",
                "All transactions are signed in your wallet.",
                "Deployment requires explicit confirmation of network, cost and parameters.",
                "Testnet by default. Mainnet is opt-in and gated.",
                "OpenZeppelin ERC-20: no hidden mint, no balance control.",
              ].map((s) => (
                <li key={s} className="flex gap-2.5">
                  <IconShield width={16} className="mt-0.5 shrink-0 text-emerald-500" />
                  {s}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
