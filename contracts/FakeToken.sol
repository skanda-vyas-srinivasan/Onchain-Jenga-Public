// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract FakeToken is ERC20, Ownable {
    constructor() ERC20("Fake Jenga Token", "FJT") Ownable(msg.sender) {
        // Mint initial supply to deployer
        _mint(msg.sender, 1000000 * 10**decimals());
    }

    function mint(address to, uint256 amount) public onlyOwner {
        _mint(to, amount);
    }

    // Allow anyone to mint for testing (testnet only!)
    function mintForTesting(address to, uint256 amount) public {
        _mint(to, amount);
    }
}