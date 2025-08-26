const { ethers } = require("hardhat");

async function main() {
  console.log("Deploying Blockchain Jenga contracts...");

  // Get the deployer account
  const signers = await ethers.getSigners();
  const deployer = signers[0];
  
  if (!deployer) {
    throw new Error("No deployer found");
  }
  
  console.log("Deploying with account:", deployer.address);

  // Deploy FakeToken
  console.log("Deploying FakeToken...");
  const FakeToken = await ethers.getContractFactory("FakeToken");
  const fakeToken = await FakeToken.deploy();
  await fakeToken.waitForDeployment();
  const fakeTokenAddress = await fakeToken.getAddress();
  console.log("FakeToken deployed to:", fakeTokenAddress);

  // Deploy Badges
  console.log("Deploying Badges...");
  const Badges = await ethers.getContractFactory("Badges");
  const badges = await Badges.deploy();
  await badges.waitForDeployment();
  const badgesAddress = await badges.getAddress();
  console.log("Badges deployed to:", badgesAddress);

  // Deploy BlockMinerV2
  console.log("Deploying BlockMinerV2...");
  const BlockMinerV2 = await ethers.getContractFactory("BlockMinerV2");
  const blockMiner = await BlockMinerV2.deploy(fakeTokenAddress, badgesAddress);
  await blockMiner.waitForDeployment();
  const blockMinerAddress = await blockMiner.getAddress();
  console.log("BlockMinerV2 deployed to:", blockMinerAddress);

  // Transfer ownership of Badges to BlockMinerV2
  console.log("Transferring Badges ownership to BlockMinerV2...");
  await badges.transferOwnership(blockMinerAddress);
  console.log("Badges ownership transferred!");

  // Mint some test tokens to deployer
  console.log("Minting test tokens...");
  await fakeToken.mintForTesting(deployer.address, ethers.parseEther("10000"));
  console.log("Test tokens minted!");

  console.log("\n=== Deployment Summary ===");
  console.log("FakeToken:", fakeTokenAddress);
  console.log("Badges:", badgesAddress);
  console.log("BlockMinerV2:", blockMinerAddress);
  console.log("Deployer:", deployer.address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });