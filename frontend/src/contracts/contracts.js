// Contract addresses - deployed on Sepolia testnet (MASSIVELY AGGRESSIVE INSTABILITY PENALTIES VERSION)
export const CONTRACT_ADDRESSES = {
  FAKE_TOKEN: "0xcB865C5503bAcC56202795Ad4bCFe9afC4AedeCc",
  BADGES: "0xA7e684460AD3092392647477E231aAe1257b459a", 
  BLOCK_MINER: "0x54a8FF63cAdbcaE2Ee508d3888D84b017d35c6eE",
};

// Import the full ABI from the compiled contract
import BlockMinerABI from './BlockMinerV2.json';

export const BLOCK_MINER_ABI = BlockMinerABI.abi;

export const FAKE_TOKEN_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function mintForTesting(address to, uint256 amount) external"
];
