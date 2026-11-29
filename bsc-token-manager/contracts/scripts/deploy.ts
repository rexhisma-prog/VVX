/**
 * CLI deployment (optional — the web app can deploy straight from your wallet).
 *
 *   npx hardhat run scripts/deploy.ts --network bscTestnet
 *
 * Mainnet is refused unless CONFIRM_MAINNET_DEPLOY=I_UNDERSTAND is set.
 */
import { ethers, network, run } from "hardhat";
import * as readline from "readline/promises";

const RESERVED_SYMBOLS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD", "TUSD", "USDD", "WBNB", "BNB", "ETH", "BTCB"];

async function main() {
  const name = process.env.TOKEN_NAME || "USDT";
  const symbol = process.env.TOKEN_SYMBOL || "USDT";
  const supply = BigInt(process.env.TOKEN_INITIAL_SUPPLY || "2000");
  const decimals = Number(process.env.TOKEN_DECIMALS || "18");

  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployer account. Set DEPLOYER_PRIVATE_KEY in contracts/.env");

  if (chainId === 56) {
    if (process.env.CONFIRM_MAINNET_DEPLOY !== "I_UNDERSTAND") {
      throw new Error("Refusing to deploy to BNB Smart Chain MAINNET. Set CONFIRM_MAINNET_DEPLOY=I_UNDERSTAND to proceed.");
    }
    if (RESERVED_SYMBOLS.includes(symbol.toUpperCase())) {
      throw new Error(
        `Symbol "${symbol}" belongs to an existing, well-known asset. To avoid impersonation it may only be used on testnet.`,
      );
    }
  }

  const balance = await ethers.provider.getBalance(deployer.address);
  const Token = await ethers.getContractFactory("PrivateToken");
  const deployTx = await Token.getDeployTransaction(name, symbol, supply, decimals);
  const gas = await ethers.provider.estimateGas({ ...deployTx, from: deployer.address });
  const fee = await ethers.provider.getFeeData();
  const cost = gas * (fee.gasPrice ?? 0n);

  console.log("\n=== Deployment summary ===");
  console.log(`Network:        ${network.name} (chain ID ${chainId})`);
  console.log(`Deployer:       ${deployer.address}`);
  console.log(`Balance:        ${ethers.formatEther(balance)} BNB`);
  console.log(`Token:          ${name} (${symbol}), ${decimals} decimals`);
  console.log(`Initial supply: ${supply} (minted to deployer)`);
  console.log(`Estimated gas:  ${gas} (~${ethers.formatEther(cost)} BNB)`);
  console.log("Note: this is a privately created token, NOT official Tether USDT.\n");

  if (!process.env.SKIP_CONFIRM) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question('Type "deploy" to pay gas and deploy: ');
    rl.close();
    if (answer.trim() !== "deploy") {
      console.log("Aborted.");
      return;
    }
  }

  const token = await Token.deploy(name, symbol, supply, decimals);
  console.log(`Tx hash:        ${token.deploymentTransaction()?.hash}`);
  await token.waitForDeployment();
  const address = await token.getAddress();
  console.log(`Contract:       ${address}`);

  const explorer = chainId === 56 ? "https://bscscan.com" : chainId === 97 ? "https://testnet.bscscan.com" : null;
  if (explorer) console.log(`Explorer:       ${explorer}/address/${address}`);

  if (process.env.ETHERSCAN_API_KEY && network.name !== "hardhat") {
    console.log("\nWaiting for 5 confirmations before verifying…");
    await token.deploymentTransaction()?.wait(5);
    await run("verify:verify", {
      address,
      constructorArguments: [name, symbol, supply, decimals],
    });
  } else {
    console.log(
      `\nVerify with:\n  npx hardhat verify --network ${network.name} ${address} "${name}" "${symbol}" ${supply} ${decimals}`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
