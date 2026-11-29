import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

const NAME = "USDT";
const SYMBOL = "USDT";
const SUPPLY = 2_000n;
const DECIMALS = 18;

describe("PrivateToken", () => {
  async function deployFixture() {
    const [deployer, alice, bob] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("PrivateToken");
    const token = await Token.deploy(NAME, SYMBOL, SUPPLY, DECIMALS);
    await token.waitForDeployment();
    return { token, deployer, alice, bob, Token };
  }

  describe("deployment", () => {
    it("sets metadata", async () => {
      const { token } = await loadFixture(deployFixture);
      expect(await token.name()).to.equal(NAME);
      expect(await token.symbol()).to.equal(SYMBOL);
      expect(await token.decimals()).to.equal(DECIMALS);
    });

    it("mints the entire initial supply to the deployer, once", async () => {
      const { token, deployer } = await loadFixture(deployFixture);
      const expected = SUPPLY * 10n ** 18n;
      expect(await token.totalSupply()).to.equal(expected);
      expect(await token.balanceOf(deployer.address)).to.equal(expected);
    });

    it("emits TokenCreated and a mint Transfer from the zero address", async () => {
      const { Token, deployer } = await loadFixture(deployFixture);
      const t = await Token.deploy(NAME, SYMBOL, SUPPLY, DECIMALS);
      const tx = t.deploymentTransaction()!;
      await expect(tx)
        .to.emit(t, "TokenCreated")
        .withArgs(deployer.address, NAME, SYMBOL, DECIMALS, SUPPLY * 10n ** 18n);
      await expect(tx)
        .to.emit(t, "Transfer")
        .withArgs(ethers.ZeroAddress, deployer.address, SUPPLY * 10n ** 18n);
    });

    it("exposes an on-chain disclaimer that it is not official Tether USDT", async () => {
      const { token } = await loadFixture(deployFixture);
      expect(await token.IS_PRIVATE_TOKEN()).to.equal(true);
      const disclaimer = await token.DISCLAIMER();
      expect(disclaimer).to.contain("NOT official Tether USDT");
      expect(disclaimer).to.contain("No monetary value");
    });

    it("sets the deployer as owner", async () => {
      const { token, deployer } = await loadFixture(deployFixture);
      expect(await token.owner()).to.equal(deployer.address);
    });

    it("supports custom decimals", async () => {
      const { Token } = await loadFixture(deployFixture);
      const t = await Token.deploy("Six", "SIX", 1000n, 6);
      expect(await t.decimals()).to.equal(6);
      expect(await t.totalSupply()).to.equal(1000n * 10n ** 6n);
      const z = await Token.deploy("Zero", "ZRO", 5n, 0);
      expect(await z.totalSupply()).to.equal(5n);
    });

    it("rejects decimals > 18", async () => {
      const { Token } = await loadFixture(deployFixture);
      await expect(Token.deploy("X", "X", 1n, 19))
        .to.be.revertedWithCustomError(Token, "InvalidDecimals")
        .withArgs(19);
    });

    it("rejects zero supply", async () => {
      const { Token } = await loadFixture(deployFixture);
      await expect(Token.deploy("X", "X", 0n, 18)).to.be.revertedWithCustomError(Token, "InvalidSupply");
    });

    it("rejects empty name or symbol", async () => {
      const { Token } = await loadFixture(deployFixture);
      await expect(Token.deploy("", "X", 1n, 18)).to.be.revertedWithCustomError(Token, "EmptyMetadata");
      await expect(Token.deploy("X", "", 1n, 18)).to.be.revertedWithCustomError(Token, "EmptyMetadata");
    });

    it("reverts on supply overflow", async () => {
      const { Token } = await loadFixture(deployFixture);
      await expect(Token.deploy("X", "X", ethers.MaxUint256, 18)).to.be.revertedWithPanic(0x11);
    });
  });

  describe("no hidden minting / balance manipulation", () => {
    it("has no functions beyond standard ERC-20, ownership and read-only metadata", async () => {
      const { token } = await loadFixture(deployFixture);
      const fns = token.interface.fragments
        .filter((f) => f.type === "function")
        .map((f) => (f as any).name as string)
        .sort();
      expect(fns).to.deep.equal(
        [
          "DISCLAIMER",
          "IS_PRIVATE_TOKEN",
          "acceptOwnership",
          "allowance",
          "approve",
          "balanceOf",
          "decimals",
          "name",
          "owner",
          "pendingOwner",
          "renounceOwnership",
          "symbol",
          "totalSupply",
          "transfer",
          "transferFrom",
          "transferOwnership",
        ].sort(),
      );
    });

    it("total supply never changes through transfers", async () => {
      const { token, alice, bob } = await loadFixture(deployFixture);
      const before = await token.totalSupply();
      await token.transfer(alice.address, 100n);
      await token.connect(alice).transfer(bob.address, 40n);
      expect(await token.totalSupply()).to.equal(before);
    });
  });

  describe("transfers", () => {
    it("transfers between wallets and emits Transfer", async () => {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      const amount = ethers.parseUnits("150", DECIMALS);
      await expect(token.transfer(alice.address, amount))
        .to.emit(token, "Transfer")
        .withArgs(deployer.address, alice.address, amount);
      expect(await token.balanceOf(alice.address)).to.equal(amount);
    });

    it("reverts when sender has insufficient balance", async () => {
      const { token, alice, bob } = await loadFixture(deployFixture);
      await expect(token.connect(alice).transfer(bob.address, 1n)).to.be.revertedWithCustomError(
        token,
        "ERC20InsufficientBalance",
      );
    });

    it("reverts on transfer to the zero address", async () => {
      const { token } = await loadFixture(deployFixture);
      await expect(token.transfer(ethers.ZeroAddress, 1n)).to.be.revertedWithCustomError(
        token,
        "ERC20InvalidReceiver",
      );
    });

    it("supports approve / transferFrom", async () => {
      const { token, deployer, alice, bob } = await loadFixture(deployFixture);
      await token.approve(alice.address, 500n);
      expect(await token.allowance(deployer.address, alice.address)).to.equal(500n);
      await token.connect(alice).transferFrom(deployer.address, bob.address, 200n);
      expect(await token.balanceOf(bob.address)).to.equal(200n);
      expect(await token.allowance(deployer.address, alice.address)).to.equal(300n);
      await expect(
        token.connect(alice).transferFrom(deployer.address, bob.address, 301n),
      ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");
    });
  });

  describe("ownership (Ownable2Step)", () => {
    it("owner cannot touch other balances", async () => {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      await token.transfer(alice.address, 10n);
      // The only way to move Alice's tokens is with Alice's own signature / allowance.
      await expect(
        token.connect(deployer).transferFrom(alice.address, deployer.address, 10n),
      ).to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance");
    });

    it("requires the new owner to accept", async () => {
      const { token, deployer, alice } = await loadFixture(deployFixture);
      await token.transferOwnership(alice.address);
      expect(await token.owner()).to.equal(deployer.address);
      expect(await token.pendingOwner()).to.equal(alice.address);
      await token.connect(alice).acceptOwnership();
      expect(await token.owner()).to.equal(alice.address);
    });

    it("blocks non-owners from ownership functions", async () => {
      const { token, alice } = await loadFixture(deployFixture);
      await expect(token.connect(alice).transferOwnership(alice.address)).to.be.revertedWithCustomError(
        token,
        "OwnableUnauthorizedAccount",
      );
      await expect(token.connect(alice).acceptOwnership()).to.be.revertedWithCustomError(
        token,
        "OwnableUnauthorizedAccount",
      );
    });

    it("can renounce ownership", async () => {
      const { token } = await loadFixture(deployFixture);
      await token.renounceOwnership();
      expect(await token.owner()).to.equal(ethers.ZeroAddress);
    });
  });
});
