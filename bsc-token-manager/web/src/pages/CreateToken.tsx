import { useEffect, useMemo, useState } from "react";
import { useAccount, useBalance, useDeployContract, usePublicClient } from "wagmi";
import { encodeDeployData, formatEther, getAddress, type Hash } from "viem";
import { useAppState } from "../state";
import { CHAIN_META, MAINNET_ENABLED, explorerAddress, isSupportedChain } from "../config/chains";
import { PRIVATE_TOKEN_ABI, PRIVATE_TOKEN_BYTECODE, COMPILER_VERSION } from "../lib/contract";
import { DECIMAL_OPTIONS, DEFAULT_FORM, validateTokenForm, type TokenForm } from "../lib/validation";
import { errorMessage, formatToken, shortAddress } from "../lib/format";
import { registry } from "../lib/registry";
import { useConfirmations } from "../hooks/useConfirmations";
import { Badge, Card, CopyButton, ExternalLink, Modal, PrivateTokenNotice, Row } from "../components/ui";
import { TxStatus } from "../components/TxStatus";
import { WalletButton } from "../components/WalletButton";
import { IconAlert, IconCheck, IconShield, IconSpinner } from "../components/Icons";

const MAINNET_PHRASE = "DEPLOY TO MAINNET";

interface Estimate {
  gas: bigint;
  gasPrice: bigint;
  cost: bigint;
}

export default function CreateToken() {
  const { chainId, setTab, select } = useAppState();
  const { address, isConnected, chainId: walletChain } = useAccount();
  const client = usePublicClient({ chainId });
  const { data: bnb } = useBalance({ address, chainId, query: { enabled: Boolean(address) } });
  const meta = CHAIN_META[chainId];

  const [form, setForm] = useState<TokenForm>(DEFAULT_FORM);
  const [touched, setTouched] = useState(false);
  const errors = useMemo(() => validateTokenForm(form, chainId), [form, chainId]);
  const valid = Object.keys(errors).length === 0;

  const [reviewOpen, setReviewOpen] = useState(false);
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [phrase, setPhrase] = useState("");

  const deploy = useDeployContract();
  const [deployment, setDeployment] = useState<{ hash: Hash; form: TokenForm; chainId: number } | null>(null);
  const { receipt, confirmations } = useConfirmations(deployment?.chainId ?? chainId, deployment?.hash);
  const contractAddress = receipt.data?.contractAddress ? getAddress(receipt.data.contractAddress) : undefined;

  const args = [form.name.trim(), form.symbol.trim(), BigInt(/^\d+$/.test(form.supply) ? form.supply : "0"), form.decimals] as const;
  const canDeploy = isConnected && isSupportedChain(walletChain) && walletChain === chainId;

  async function openReview() {
    setTouched(true);
    if (!valid || !canDeploy || !client || !address) return;
    setAck(false);
    setPhrase("");
    setEstimate(null);
    setEstimateError(null);
    deploy.reset();
    setReviewOpen(true);
    try {
      const data = encodeDeployData({ abi: PRIVATE_TOKEN_ABI, bytecode: PRIVATE_TOKEN_BYTECODE, args: [...args] });
      const [gas, gasPrice] = await Promise.all([client.estimateGas({ account: address, data }), client.getGasPrice()]);
      setEstimate({ gas, gasPrice, cost: gas * gasPrice });
    } catch (e) {
      setEstimateError(errorMessage(e));
    }
  }

  const insufficient = estimate && bnb ? bnb.value < estimate.cost : false;
  const mainnetOk = chainId !== 56 || phrase === MAINNET_PHRASE;
  const confirmEnabled = ack && mainnetOk && estimate && !insufficient && !deploy.isPending;

  async function confirmDeploy() {
    if (!confirmEnabled) return;
    try {
      const hash = await deploy.deployContractAsync({
        abi: PRIVATE_TOKEN_ABI,
        bytecode: PRIVATE_TOKEN_BYTECODE,
        args: [...args],
        chainId,
        gas: (estimate!.gas * 120n) / 100n,
      });
      setDeployment({ hash, form: { ...form, name: form.name.trim(), symbol: form.symbol.trim() }, chainId });
      setReviewOpen(false);
    } catch {
      /* error shown from deploy.error */
    }
  }

  // Register the token once the deployment is mined and code exists at the address.
  useEffect(() => {
    if (!deployment || !receipt.data || receipt.data.status !== "success" || !contractAddress || !client) return;
    let cancelled = false;
    (async () => {
      const code = await client.getCode({ address: contractAddress });
      if (cancelled || !code || code === "0x") return;
      registry.upsert({
        address: contractAddress,
        chainId: deployment.chainId,
        name: deployment.form.name,
        symbol: deployment.form.symbol,
        decimals: deployment.form.decimals,
        initialSupply: deployment.form.supply,
        deployer: receipt.data!.from,
        txHash: deployment.hash,
        deployBlock: receipt.data!.blockNumber.toString(),
        createdAt: Date.now(),
        source: "deployed",
      });
      select(contractAddress);
    })();
    return () => {
      cancelled = true;
    };
  }, [deployment, receipt.data, contractAddress, client, select]);

  const set = <K extends keyof TokenForm>(k: K, v: TokenForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const err = (k: keyof TokenForm) => (touched || form[k] !== DEFAULT_FORM[k]) && errors[k];

  return (
    <div className="space-y-6">
      <div className="animate-fade-up">
        <p className="label text-emerald-400/80">Token creator</p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">Deploy a new BEP-20 token</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Standard OpenZeppelin ERC-20. The full supply is minted once to your wallet. No mint function exists after deployment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card title="Token parameters" className="xl:col-span-3" delay={60}>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              openReview();
            }}
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Token name" error={err("name")}>
                <input className="input" value={form.name} maxLength={64} onChange={(e) => set("name", e.target.value)} placeholder="My Test Token" />
              </Field>
              <Field label="Token symbol" error={err("symbol")}>
                <input
                  className="input uppercase"
                  value={form.symbol}
                  maxLength={11}
                  onChange={(e) => set("symbol", e.target.value.replace(/\s/g, ""))}
                  placeholder="TEST"
                />
              </Field>
              <Field label="Initial supply (whole tokens)" error={err("supply")}>
                <input
                  className="input"
                  inputMode="numeric"
                  value={form.supply}
                  onChange={(e) => set("supply", e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="2000"
                />
              </Field>
              <Field label="Decimal precision" error={err("decimals")}>
                <select className="input" value={form.decimals} onChange={(e) => set("decimals", Number(e.target.value))}>
                  {DECIMAL_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} {d === 18 ? "(standard)" : d === 6 ? "(stablecoin-style)" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <PrivateTokenNotice />

            <div className="flex flex-col gap-3 border-t border-white/[0.05] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-zinc-500">
                Target network:{" "}
                <span className={chainId === 56 ? "font-medium text-amber-300" : "font-medium text-zinc-200"}>
                  {meta.label} ({chainId})
                </span>
                {!MAINNET_ENABLED && <span className="block text-xs text-zinc-600">Mainnet is disabled in this build.</span>}
              </div>
              {isConnected ? (
                <button type="submit" className="btn-primary" disabled={!canDeploy || (touched && !valid)}>
                  <IconShield /> Review deployment
                </button>
              ) : (
                <WalletButton />
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card title="Preview" delay={120}>
            <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.12] via-ink-900 to-ink-900 p-5">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/10 blur-2xl" />
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/15 font-display text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                  {(form.symbol || "?").toUpperCase().slice(0, 4)}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-semibold text-zinc-50">{form.name || "Token name"}</div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    {form.symbol.toUpperCase() || "SYMBOL"} · BEP-20 <Badge tone="amber">Private</Badge>
                  </div>
                </div>
              </div>
              <div className="mt-5">
                <div className="label">Initial supply → your wallet</div>
                <div className="mt-1 font-display text-2xl font-semibold text-zinc-50">
                  {/^\d+$/.test(form.supply) ? BigInt(form.supply).toLocaleString("en-US") : "—"}{" "}
                  <span className="text-sm text-zinc-500">{form.symbol.toUpperCase()}</span>
                </div>
                <div className="mono mt-1 text-xs text-zinc-600">
                  = {/^\d+$/.test(form.supply) ? form.supply : "0"} × 10^{form.decimals} base units
                </div>
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-xs text-zinc-500">
              <li>• Contract: PrivateToken.sol (OpenZeppelin ERC20 + Ownable2Step)</li>
              <li>• Compiler {COMPILER_VERSION}, optimizer 200 runs</li>
              <li>• On-chain DISCLAIMER(): “NOT official Tether USDT … No monetary value.”</li>
            </ul>
          </Card>

          {deployment && (
            <Card title="Deployment" delay={0}>
              <div className="space-y-4">
                <TxStatus chainId={deployment.chainId} hash={deployment.hash} label="Deployment" />
                {contractAddress && (
                  <div className="animate-fade-up rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-300">
                      <IconCheck width={16} /> Contract deployed
                    </div>
                    <div className="label mb-1">Contract address</div>
                    <div className="flex items-center gap-1">
                      <span className="mono break-all text-zinc-100">{contractAddress}</span>
                      <CopyButton value={contractAddress} label="Copy" />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3 text-sm">
                      <ExternalLink href={explorerAddress(deployment.chainId, contractAddress)}>View on BscScan</ExternalLink>
                      <button className="text-emerald-400 hover:text-emerald-300" onClick={() => setTab("manage")}>
                        Manage token →
                      </button>
                    </div>
                    <div className="mt-4">
                      <div className="label mb-1">Verify source code (from /contracts)</div>
                      <VerifyCommand
                        chainId={deployment.chainId}
                        address={contractAddress}
                        form={deployment.form}
                      />
                    </div>
                    <p className="mt-3 text-xs text-zinc-500">{confirmations} confirmation{confirmations === 1 ? "" : "s"} so far.</p>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>

      <Modal open={reviewOpen} onClose={() => !deploy.isPending && setReviewOpen(false)} title="Confirm deployment" wide>
        <div className="space-y-4">
          {chainId === 56 ? (
            <div className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-200">
              <IconAlert className="mt-0.5 shrink-0" />
              <span>
                You are about to deploy on <strong>BNB Smart Chain MAINNET</strong>. This costs real BNB and cannot be undone.
              </span>
            </div>
          ) : (
            <Badge tone="emerald">Testnet — gas is paid with free test BNB</Badge>
          )}

          <div className="rounded-xl border border-white/[0.06] bg-ink-900 px-4">
            <Row label="Network">{meta.label}</Row>
            <Row label="Chain ID"><span className="mono">{chainId}</span></Row>
            <Row label="Deployer (owner)"><span className="mono">{shortAddress(address, 6)}</span></Row>
            <Row label="Name / Symbol">{form.name.trim()} / {form.symbol.trim()}</Row>
            <Row label="Initial supply">{BigInt(form.supply || "0").toLocaleString("en-US")} (minted to deployer)</Row>
            <Row label="Decimals">{form.decimals}</Row>
            <Row label="Estimated gas">
              {estimate ? estimate.gas.toLocaleString() : estimateError ? <span className="text-red-300">failed</span> : <IconSpinner width={14} className="inline text-zinc-500" />}
            </Row>
            <Row label="Estimated fee">
              {estimate ? (
                <span className={insufficient ? "text-red-300" : ""}>
                  ≈ {Number(formatEther(estimate.cost)).toFixed(6)} BNB
                </span>
              ) : (
                "…"
              )}
            </Row>
            <Row label="Your BNB balance">{formatToken(bnb?.value, 18, 6)} BNB</Row>
          </div>

          {estimateError && <p className="text-sm text-red-300">Gas estimation failed: {estimateError}</p>}
          {insufficient && (
            <p className="text-sm text-red-300">
              Insufficient BNB for gas.{" "}
              {meta.faucet && <ExternalLink href={meta.faucet}>Get testnet BNB</ExternalLink>}
            </p>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.06] bg-ink-900 p-3.5 text-sm text-zinc-300">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-500" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>
              I understand this is a <strong>privately created token</strong>, not official Tether USDT, with no monetary value, and I will not
              represent it otherwise.
            </span>
          </label>

          {chainId === 56 && (
            <div>
              <label className="label mb-1.5 block">Type “{MAINNET_PHRASE}” to confirm</label>
              <input className="input" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder={MAINNET_PHRASE} />
            </div>
          )}

          {deploy.error && <p className="text-sm text-red-300">{errorMessage(deploy.error)}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button className="btn-ghost" onClick={() => setReviewOpen(false)} disabled={deploy.isPending}>
              Cancel
            </button>
            <button className="btn-primary" disabled={!confirmEnabled} onClick={confirmDeploy}>
              {deploy.isPending ? (
                <>
                  <IconSpinner /> Confirm in wallet…
                </>
              ) : (
                "Sign & deploy"
              )}
            </button>
          </div>
          <p className="text-center text-xs text-zinc-600">Your wallet will show the final transaction for you to sign. Nothing is sent until you approve it there.</p>
        </div>
      </Modal>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | false; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {error && <span className="mt-1.5 block text-xs text-red-400">{error}</span>}
    </label>
  );
}

export function VerifyCommand({ chainId, address, form }: { chainId: number; address: string; form: Pick<TokenForm, "name" | "symbol" | "supply" | "decimals"> }) {
  const network = chainId === 56 ? "bscMainnet" : "bscTestnet";
  const esc = (s: string) => s.replace(/(["\\$`])/g, "\\$1");
  const cmd = `npx hardhat verify --network ${network} ${address} "${esc(form.name)}" "${esc(form.symbol)}" ${form.supply} ${form.decimals}`;
  return (
    <div className="flex items-start gap-1 rounded-lg bg-ink-950 p-2.5">
      <code className="mono flex-1 break-all text-[11px] text-zinc-400">{cmd}</code>
      <CopyButton value={cmd} />
    </div>
  );
}
