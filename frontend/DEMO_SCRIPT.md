# On-chain Jenga Demo Script

## Opening Hook (30 seconds)
"What if we took the classic childhood game of Jenga and put it on the blockchain? Today I'm showing you On-chain Jenga - a fully decentralized tower game where every block removal is a smart contract transaction, and the tower's physics are calculated on-chain."

## 1. Landing Page & Wallet Connection (1 minute)

**Show:** Homepage with title "On-chain Jenga - The classic tower game, now on blockchain!"

**Explain:** 
- "This is a fully decentralized game built on blockchain"
- "First, I need to connect my wallet to play"

**Action:** Click wallet connection, select MetaMask, connect

**Key Point:** "Notice how the app immediately recognizes my wallet address and shows my token balance"

## 2. Token System & Economy (1 minute)

**Show:** Token balance display and mint button

**Explain:**
- "The game uses JFT (Jenga Fake Tokens) for entry fees"
- "Players stake tokens to join games - winner takes the pot"
- "I can mint test tokens for demo purposes"

**Action:** Click "Mint 1000 JFT" button, show balance update

**Key Point:** "This creates real blockchain transactions - every token mint is recorded on-chain"

## 3. Game Dashboard & Navigation (1 minute)

**Show:** Main dashboard with game options

**Explain:**
- "From here I can create new games, join existing games, or view my active games"
- "Each game is a smart contract with its own state and rules"

**Point out:**
- Create Game button
- Join Game button  
- My Games section (currently empty)
- Test Room (development feature)

## 4. Creating a Game (2 minutes)

**Action:** Click "Create Game"

**Show & Explain each setting:**
- "Tower Height: Choose 10-54 blocks (I'll pick 20 for a quick demo)"
- "Max Players: 2-4 players (I'll choose 2 for simplicity)" 
- "Entry Fee: Stake tokens to play (I'll set 100 JFT)"
- "Turn Timer: Players have limited time per move (60 seconds)"
- "Charity Mode: Optional - winner can donate winnings"

**Action:** Fill settings and click "Create Game"

**Key Point:** "This deploys a new game contract to the blockchain - we're literally creating a new smart contract for each game"

## 5. Game Lobby & Waiting (1 minute)

**Show:** Game waiting room with game details

**Explain:**
- "The game contract is now deployed and waiting for players"
- "Other players can find and join this game"
- "All game state is stored on-chain - players, stakes, current turn, etc."

**Demo tip:** "For the demo, I'll simulate having a second player join" or "I have another wallet ready to join"

## 6. Gameplay - The Core Experience (3 minutes)

**Show:** 3D tower view with interactive blocks

**Explain the UI:**
- "This 3D tower represents the blockchain state"
- "Each block's position and availability is calculated from smart contract data"
- "Red blocks are risky - high probability of collapse"
- "I can only remove blocks on my turn"

**Demonstrate Turn Flow:**
1. **Commit Phase:** "First, I secretly commit to which block I want to remove"
   - Click on a block, show selection
   - Click "Commit Move"
   - "This creates a cryptographic commitment on-chain"

2. **Reveal Phase:** "Then I reveal my actual choice"
   - Click "Reveal Move" 
   - "The smart contract verifies my commitment and executes the move"

3. **Physics Calculation:** "The contract calculates if the tower collapses"
   - Show tower animation if collapse occurs
   - "All physics are computed on-chain using deterministic algorithms"

**Key Points:**
- "Every move requires two blockchain transactions - commit then reveal"
- "The commit-reveal scheme prevents cheating"
- "Tower physics are 100% deterministic and verifiable"

## 7. Game End & Results (1 minute)

**Show:** Game over screen with winner/loser

**Explain:**
- "Games can end by tower collapse or timeout"
- "The smart contract automatically determines winners and transfers tokens"
- "All results are permanent and verifiable on-chain"

**Show:** Updated token balances and game history

## 8. Advanced Features (1 minute)

**Highlight additional features:**
- "Sound effects and smooth animations enhance the experience"
- "Multiple game formats and tower sizes"
- "Real-time game state synchronization"
- "Charity integration for social impact gaming"

## Closing & Technical Highlights (1 minute)

**Summarize the innovation:**
- "This isn't just Jenga with crypto - it's a fully on-chain physics simulation"
- "Every game state, move, and outcome is verifiable and permanent"
- "Combines classic gameplay with modern blockchain technology"
- "Demonstrates how complex game logic can run entirely on smart contracts"

**Call to Action:**
"Try it yourself - the game is live and you can create your first blockchain Jenga tower in under 2 minutes"

---

## Demo Tips:
- **Timing:** Total demo should be 8-10 minutes
- **Have backup wallets** ready with tokens for multiplayer demos
- **Practice the commit-reveal flow** - it's the most complex part
- **Emphasize blockchain benefits:** verifiability, decentralization, permanent records
- **Show error handling:** What happens if moves fail, timeouts occur, etc.
- **Keep energy high** - this is a fun game, not just a technical demo!

## Common Questions to Address:
- **Q: "Why blockchain for Jenga?"** A: Provably fair physics, permanent records, no central server needed
- **Q: "How fast are moves?"** A: Depends on network, but typically 5-30 seconds per transaction
- **Q: "Can you cheat?"** A: Impossible - all logic runs on smart contracts with cryptographic commitments