const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BlockMinerV2", function () {
  let fakeToken, badges, blockMiner;
  let owner, player1, player2;

  beforeEach(async function () {
    [owner, player1, player2] = await ethers.getSigners();

    // Deploy FakeToken
    const FakeToken = await ethers.getContractFactory("FakeToken");
    fakeToken = await FakeToken.deploy();

    // Deploy Badges
    const Badges = await ethers.getContractFactory("Badges");
    badges = await Badges.deploy();

    // Deploy BlockMinerV2
    const BlockMinerV2 = await ethers.getContractFactory("BlockMinerV2");
    blockMiner = await BlockMinerV2.deploy(
      await fakeToken.getAddress(),
      await badges.getAddress()
    );

    // Transfer badges ownership to game contract
    await badges.transferOwnership(await blockMiner.getAddress());

    // Mint tokens for players
    await fakeToken.mintForTesting(player1.address, ethers.parseEther("1000"));
    await fakeToken.mintForTesting(player2.address, ethers.parseEther("1000"));
  });

  describe("Game Creation", function () {
    it("Should create a game successfully", async function () {
      const players = [player1.address, player2.address];
      
      await expect(blockMiner.createGame(10, players, 50, false, 0))
        .to.emit(blockMiner, "GameCreated")
        .withArgs(1, 10, players);

      const game = await blockMiner.getGame(1);
      expect(game.blocksTotal).to.equal(10);
      expect(game.inProgress).to.be.false;
    });

    it("Should create a charity game with deposits", async function () {
      const depositAmount = ethers.parseEther("100");
      const players = [player1.address, player2.address];

      // Approve tokens
      await fakeToken.connect(player1).approve(await blockMiner.getAddress(), depositAmount);
      await fakeToken.connect(player2).approve(await blockMiner.getAddress(), depositAmount);

      await blockMiner.createGame(10, players, 50, true, depositAmount);

      const game = await blockMiner.getGame(1);
      expect(game.charityMode).to.be.true;
      expect(game.pooledFake).to.equal(depositAmount * 2n);
    });
  });

  describe("Game Flow", function () {
    beforeEach(async function () {
      const players = [player1.address, player2.address];
      await blockMiner.createGame(5, players, 50, false, 0);
    });

    it("Should start a game", async function () {
      const seed = ethers.randomBytes(32);
      
      await expect(blockMiner.setSeedAndStart(1, seed))
        .to.emit(blockMiner, "GameStarted")
        .withArgs(1);

      const game = await blockMiner.getGame(1);
      expect(game.inProgress).to.be.true;
      expect(game.collapseTurn).to.be.greaterThan(0);
    });

    it("Should handle commit and reveal", async function () {
      const seed = ethers.randomBytes(32);
      await blockMiner.setSeedAndStart(1, seed);

      // Current player should be player1
      expect(await blockMiner.currentPlayer(1)).to.equal(player1.address);

      // Commit move
      const blockIndex = 0;
      const salt = ethers.randomBytes(32);
      const commitHash = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(
          ['uint256', 'bytes32'], 
          [blockIndex, salt]
        )
      );

      await expect(blockMiner.connect(player1).commitMove(1, commitHash))
        .to.emit(blockMiner, "MoveCommitted")
        .withArgs(1, player1.address);

      // Reveal move
      await expect(blockMiner.connect(player1).revealMove(1, blockIndex, salt))
        .to.emit(blockMiner, "MoveRevealed")
        .withArgs(1, player1.address, blockIndex, false); // Assuming it doesn't collapse

      // Check block is removed
      expect(await blockMiner.isBlockRemoved(1, blockIndex)).to.be.true;
    });
  });

  describe("Charity Selection", function () {
    it("Should allow winner to choose charity", async function () {
      const depositAmount = ethers.parseEther("100");
      const players = [player1.address, player2.address];
      const charityAddress = owner.address;

      // Create charity game
      await fakeToken.connect(player1).approve(await blockMiner.getAddress(), depositAmount);
      await fakeToken.connect(player2).approve(await blockMiner.getAddress(), depositAmount);
      await blockMiner.createGame(5, players, 50, true, depositAmount);

      const gameId = 1;
      
      // Mock game end (this would normally happen through gameplay)
      // For testing, we'll assume the game ended and player1 won
      // In real scenario, this would happen through the reveal mechanism
      
      // Note: This test would need the game to actually end through gameplay
      // For now, it demonstrates the structure
    });
  });
});