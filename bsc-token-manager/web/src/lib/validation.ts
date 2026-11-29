import { maxUint256 } from "viem";
import { RESERVED_MAINNET_SYMBOLS } from "../config/chains";

export interface TokenForm {
  name: string;
  symbol: string;
  supply: string;
  decimals: number;
}

export const DEFAULT_FORM: TokenForm = { name: "USDT", symbol: "USDT", supply: "2000", decimals: 18 };
export const DECIMAL_OPTIONS = [0, 2, 6, 8, 9, 12, 18];

export function validateTokenForm(f: TokenForm, chainId: number): Partial<Record<keyof TokenForm, string>> {
  const e: Partial<Record<keyof TokenForm, string>> = {};
  const name = f.name.trim();
  const symbol = f.symbol.trim();
  if (!name) e.name = "Name is required.";
  else if (name.length > 64) e.name = "Max 64 characters.";
  else if (/tether/i.test(name)) e.name = "Do not use the Tether brand in a private token's name.";

  if (!symbol) e.symbol = "Symbol is required.";
  else if (!/^[A-Za-z0-9]{1,11}$/.test(symbol)) e.symbol = "1–11 letters or digits.";
  else if (chainId === 56 && RESERVED_MAINNET_SYMBOLS.includes(symbol.toUpperCase()))
    e.symbol = `"${symbol.toUpperCase()}" is the symbol of an existing asset and is blocked on mainnet to prevent impersonation. Use it on testnet only.`;

  if (!/^\d+$/.test(f.supply)) e.supply = "Whole number only.";
  else {
    const s = BigInt(f.supply);
    if (s === 0n) e.supply = "Must be greater than 0.";
    else if (s * 10n ** BigInt(f.decimals) > maxUint256) e.supply = "Supply too large for this decimal precision.";
  }
  if (!Number.isInteger(f.decimals) || f.decimals < 0 || f.decimals > 18) e.decimals = "0–18.";
  return e;
}
