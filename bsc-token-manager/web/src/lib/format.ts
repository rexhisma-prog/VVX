import { formatUnits } from "viem";

export function shortAddress(addr?: string, chars = 4) {
  if (!addr) return "";
  return `${addr.slice(0, 2 + chars)}…${addr.slice(-chars)}`;
}

export function formatToken(value: bigint | undefined, decimals: number | undefined, maxFraction = 4) {
  if (value === undefined || decimals === undefined) return "—";
  const s = formatUnits(value, decimals);
  const [int, frac = ""] = s.split(".");
  const intFmt = BigInt(int).toLocaleString("en-US");
  const fracTrim = frac.slice(0, maxFraction).replace(/0+$/, "");
  return fracTrim ? `${intFmt}.${fracTrim}` : intFmt;
}

export function timeAgo(ts: number) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function errorMessage(e: unknown): string {
  if (!e) return "";
  const anyE = e as { shortMessage?: string; message?: string; name?: string };
  if (anyE.name === "UserRejectedRequestError" || /rejected|denied/i.test(anyE.message ?? ""))
    return "Request rejected in wallet.";
  if (anyE.name === "ProviderNotFoundError" || /provider not found/i.test(anyE.message ?? ""))
    return "No wallet extension found in this browser. Install MetaMask (metamask.io/download) and reload, or use WalletConnect with your phone.";
  return anyE.shortMessage || anyE.message || String(e);
}
