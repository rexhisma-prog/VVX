/**
 * Copies the compiled ABI + bytecode of PrivateToken into the web app so the
 * browser can deploy the exact same, tested bytecode via the user's wallet.
 *
 *   npm run export
 */
import fs from "fs";
import path from "path";
import { artifacts } from "hardhat";

async function main() {
  const artifact = await artifacts.readArtifact("PrivateToken");
  const outDir = path.join(__dirname, "..", "..", "web", "src", "contracts");
  fs.mkdirSync(outDir, { recursive: true });
  const out = {
    contractName: artifact.contractName,
    sourceName: artifact.sourceName,
    compiler: "v0.8.28+commit.7893614a",
    optimizer: { enabled: true, runs: 200 },
    evmVersion: "cancun",
    abi: artifact.abi,
    bytecode: artifact.bytecode,
  };
  const file = path.join(outDir, "PrivateToken.json");
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
  console.log(`Wrote ${path.relative(process.cwd(), file)}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
