// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/**
 * @title PrivateToken
 * @notice A plain, privately created ERC-20 token for testing and personal use.
 *
 *         THIS TOKEN IS NOT ISSUED BY, ENDORSED BY OR AFFILIATED WITH TETHER
 *         OR ANY OTHER STABLECOIN ISSUER. IT IS NOT BACKED BY ANY ASSET AND
 *         HAS NO MONETARY VALUE.
 *
 * Design guarantees (all verifiable in this source):
 *  - The full supply is minted exactly once, in the constructor, to the deployer.
 *  - There is no mint function: total supply can never increase after deployment.
 *  - There is no function that lets the owner (or anyone) move, freeze, burn or
 *    otherwise alter another account's balance. Only standard ERC-20 transfer /
 *    approve / transferFrom logic from OpenZeppelin is used.
 *  - Ownership uses Ownable2Step (two-step transfer) and grants NO privileges
 *    over balances. It exists only to record who deployed/administers the token
 *    and can be renounced.
 */
contract PrivateToken is ERC20, Ownable2Step {
    /// @notice On-chain, immutable statement of what this token is.
    string public constant DISCLAIMER =
        "Privately created test token. NOT official Tether USDT or any other stablecoin. Not backed by any asset. No monetary value.";

    /// @notice Always true. Lets wallets/tools detect that this is a private token.
    bool public constant IS_PRIVATE_TOKEN = true;

    uint8 private immutable _tokenDecimals;

    /// @notice Emitted once at deployment with the full configuration.
    event TokenCreated(
        address indexed deployer,
        string name,
        string symbol,
        uint8 decimals,
        uint256 initialSupply
    );

    error InvalidDecimals(uint8 decimals);
    error InvalidSupply();
    error EmptyMetadata();

    /**
     * @param name_          Token name.
     * @param symbol_        Token symbol.
     * @param initialSupply_ Initial supply in WHOLE tokens (scaled by 10**decimals_).
     * @param decimals_      Decimal precision, 0..18.
     */
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 initialSupply_,
        uint8 decimals_
    ) ERC20(name_, symbol_) Ownable(msg.sender) {
        if (bytes(name_).length == 0 || bytes(symbol_).length == 0) revert EmptyMetadata();
        if (decimals_ > 18) revert InvalidDecimals(decimals_);
        if (initialSupply_ == 0) revert InvalidSupply();

        _tokenDecimals = decimals_;
        // Checked arithmetic: reverts on overflow.
        uint256 amount = initialSupply_ * (10 ** uint256(decimals_));
        _mint(msg.sender, amount);

        emit TokenCreated(msg.sender, name_, symbol_, decimals_, amount);
    }

    function decimals() public view override returns (uint8) {
        return _tokenDecimals;
    }
}
