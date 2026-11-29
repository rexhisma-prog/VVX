import artifact from "../contracts/PrivateToken.json";
import { erc20Abi, type Abi, type Hex } from "viem";

export const PRIVATE_TOKEN_ABI = artifact.abi as Abi;
export const PRIVATE_TOKEN_BYTECODE = artifact.bytecode as Hex;
export const COMPILER_VERSION = artifact.compiler;

/** Extra read-only views exposed by PrivateToken (absent on arbitrary ERC-20s). */
export const privateTokenExtrasAbi = [
  { type: "function", name: "DISCLAIMER", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "function", name: "IS_PRIVATE_TOKEN", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
] as const;

export { erc20Abi };
