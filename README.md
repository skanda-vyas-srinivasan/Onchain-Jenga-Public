# 🧩 Blockchain Jenga

A blockchain-based version of the classic Jenga game with charity donations! Players compete to be the last safe player before the tower collapses, and winners choose charities to receive pooled testnet tokens.

## Features

- 🎮 Turn-based gameplay with commit-reveal mechanics
- 💰 Charity donation system (testnet tokens only)
- 🏆 Points and badge system
- 🔒 Anti-MEV protection via commit-reveal
- 📱 Web3 wallet integration

## Quick Start

### Prerequisites

- Node.js (v16+)
- MetaMask browser extension
- Some Sepolia ETH for gas fees

### 1. Install Dependencies

```bash
npm install
cd frontend && npm install
```

### 2. Deploy Contracts

First, copy the environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add:
- `INFURA_API_KEY`: Your Infura project ID
- `PRIVATE_KEY`: Your wallet private key (for deployment)
- `ETHERSCAN_API_KEY`: Your Etherscan API key (optional)

Deploy to Sepolia testnet:
```bash
npm run deploy:sepolia
```

Copy the contract addresses from the deployment output.

### 3. Configure Frontend

Update `frontend/src/contracts/contracts.js` with your deployed contract addresses:

```javascript
export const CONTRACT_ADDRESSES = {
  FAKE_TOKEN: "0xYourFakeTokenAddress",
  BADGES: "0xYourBadgesAddress",  
  BLOCK_MINER: "0xYourBlockMinerAddress",
};
```

### 4. Start the Frontend

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

## How to Play

1. **Connect Wallet**: Connect your MetaMask wallet
2. **Get Test Tokens**: Use the FakeToken `mintForTesting` function to get tokens
3. **Create Game**: Set up a new game with friends
4. **Play**: Take turns removing blocks using commit-reveal
5. **Win & Give**: Winner chooses a charity to receive pooled tokens

## Game Rules

- Players take turns removing blocks from the tower
- Each move uses commit-reveal to prevent MEV attacks
- The game ends when someone causes the tower to collapse
- The **winner** is the last safe player (before the loser)
- The **loser** is whoever triggers the collapse
- Winners choose charities to receive pooled tokens

## Contract Architecture

### FakeToken.sol
- ERC-20 token for testing
- Anyone can mint for testing purposes
- No real monetary value

### Badges.sol
- ERC-721 NFT badges for achievements
- Survivor, Champion, and Charitable badges
- One badge per type per player

### BlockMinerV2.sol
- Main game logic
- Commit-reveal mechanics
- Winner determination and charity routing

## Development

### Running Tests

```bash
npm test
```

### Local Development

For local testing, you can use Hardhat's local network:

```bash
npx hardhat node
```

Then deploy to localhost:
```bash
npx hardhat run scripts/deploy.js --network localhost
```

## Testnet Only!

⚠️ **Important**: This is designed for testnets only with no real monetary value. The FakeToken has no real value and this is not gambling.

## Contributing

1. Fork the repo
2. Create your feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details