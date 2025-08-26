
# claude.md (v2) — Block Miner (Testnet POC, Fake Tokens) — **IRL Winner Chooses Charity**

**What's new vs v1**
- **Winner definition:** IRL-style — the **winner (Champion)** is the **last safe mover** (the turn *before* collapse). The **loser** is the revealer who triggers the collapse.
- **Charity control:** After collapse, the **winner chooses the charity address**, and the contract routes the pooled **fake testnet tokens** there (one-time, irreversible).
- **Still demo-only:** runs on **testnet** with **FakeToken** ERC‑20 and **cosmetic NFTs** only. No real value → **not gambling**.

---

## 🧩 Core Gameplay (unchanged at a glance)
- Logical tower of `N` on-chain blocks (bitmap).
- Commit → Reveal per turn (anti-MEV).
- Hidden **collapseTurn** derived from a seed.
- On the collapse turn:
  - **Loser** = the revealer of that move.
  - **Winner / Champion** = the **last safe mover** (the player who made the immediately previous safe reveal).
  - All other players are **survivors**.

**Charity mode (POC):** players deposit **FakeToken** at start; on collapse, **winner picks the charity**, and the contract transfers the pooled FakeToken there.

---

## 🔗 Winner & Charity Logic

### Winner computation
We track `lastSafeMiner` each time a safe move is revealed. On collapse:
- If `turnCount == 1` (collapse on first move), define winner as the player **before** the loser in turn order (wrap-around). This keeps “IRL vibe” even in edge cases.
- Else: `winner = lastSafeMiner`.

### Charity selection (post-collapse)
- New function `chooseCharity(gameId, charityAddr)`:
  - Callable **only by the winner**.
  - Only allowed **once**.
  - Transfers `pooledFake` to `charityAddr` and zeros it out.
  - Emits `CharityRouted`.
- (Optional): enforce an **allowlist**; for the POC, allow any address.

---

## 📦 Contract Changes (vs v1)

### `Game` struct additions
```solidity
address winner;           // Champion (last safe mover)
address lastSafeMiner;    // updated after each safe reveal
bool charityChosen;       // winner already routed charity?
```

### New / modified events
```solidity
event GameEnded(uint256 indexed gameId, address indexed loser, address indexed winner);
event CharityRouted(uint256 indexed gameId, address indexed to, uint256 amount, address indexed by);
```

### New function
```solidity
function chooseCharity(uint256 gameId, address to) external;
```

---

## 🧩 Solidity Skeleton (updated)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IFakeToken {
  function transferFrom(address from, address to, uint256 amount) external returns (bool);
  function transfer(address to, uint256 amount) external returns (bool);
  function mint(address to, uint256 amount) external;
}

interface IBadges {
  function mintBadge(address to, uint256 badgeId) external;
}

contract BlockMinerV2 {
  struct Game {
    uint256 id;
    address[] players;
    uint256 currentPlayerIdx;
    uint256 blocksTotal;
    uint256 turnCount;
    uint256 collapseTurn;
    bytes32 seed;
    uint256 turnDeadline;
    uint256 turnWindow;
    uint256 towerBitmap;   // N <= 256
    bool inProgress;
    address loser;
    address winner;        // NEW
    address lastSafeMiner; // NEW
    address charity;       // (legacy field, unused in v2 if winner chooses dynamically)
    uint256 pooledFake;
    bool charityMode;
    bool charityChosen;    // NEW
  }

  event GameCreated(uint256 indexed gameId, uint256 N, address[] players);
  event GameStarted(uint256 indexed gameId);
  event MoveCommitted(uint256 indexed gameId, address indexed player);
  event MoveRevealed(uint256 indexed gameId, address indexed player, uint256 blockIndex, bool collapsed);
  event GameEnded(uint256 indexed gameId, address indexed loser, address indexed winner);
  event PointsAwarded(uint256 indexed gameId, address indexed player, uint256 points);
  event CharityRouted(uint256 indexed gameId, address indexed to, uint256 amount, address indexed by);
  event TurnSkipped(uint256 indexed gameId, address indexed skipper, address skippedPlayer);

  IFakeToken public fake;
  IBadges public badges;
  uint256 public nextGameId;
  mapping(uint256 => Game) public games;
  mapping(uint256 => mapping(address => bytes32)) public commits;
  mapping(address => uint256) public lifetimePoints;

  constructor(address fakeToken, address badgesNft) {
    fake = IFakeToken(fakeToken);
    badges = IBadges(badgesNft);
  }

  function createGame(
    uint256 N,
    address[] calldata players,
    uint256 turnWindow,
    bool charityMode,
    uint256 fakeDepositPerPlayer
  ) external returns (uint256 gameId) {
    require(N > 1 && N <= 256, "N out of range");
    require(players.length >= 2, "need 2+ players");
    require(turnWindow >= 3, "short window");

    gameId = ++nextGameId;
    Game storage g = games[gameId];
    g.id = gameId;
    g.blocksTotal = N;
    g.players = players;
    g.turnWindow = turnWindow;
    g.currentPlayerIdx = 0;
    g.turnCount = 0;
    g.towerBitmap = (N == 256) ? type(uint256).max : ((uint256(1) << N) - 1);
    g.charityMode = charityMode;

    if (charityMode && fakeDepositPerPlayer > 0) {
      for (uint i = 0; i < players.length; i++) {
        require(fake.transferFrom(players[i], address(this), fakeDepositPerPlayer), "deposit fail");
        g.pooledFake += fakeDepositPerPlayer;
      }
    }

    emit GameCreated(gameId, N, players);
  }

  function setSeedAndStart(uint256 gameId, bytes32 seed) external {
    Game storage g = games[gameId];
    require(!g.inProgress && g.seed == bytes32(0), "already started");
    require(g.blocksTotal > 0, "bad game");
    bytes32 finalSeed = keccak256(abi.encode(seed, block.prevrandao, block.number));
    g.seed = finalSeed;
    g.collapseTurn = 1 + (uint256(keccak256(abi.encode(finalSeed))) % g.blocksTotal);
    g.inProgress = true;
    g.turnDeadline = block.number + g.turnWindow;
    emit GameStarted(gameId);
  }

  function currentPlayer(uint256 gameId) public view returns (address) {
    Game storage g = games[gameId];
    return g.players[g.currentPlayerIdx];
  }

  mapping(uint256 => mapping(address => bytes32)) public lastCommit;

  function commitMove(uint256 gameId, bytes32 commitHash) external {
    Game storage g = games[gameId];
    require(g.inProgress, "not live");
    require(msg.sender == currentPlayer(gameId), "not your turn");
    require(block.number <= g.turnDeadline, "deadline passed");
    lastCommit[gameId][msg.sender] = commitHash;
    emit MoveCommitted(gameId, msg.sender);
  }

  function revealMove(uint256 gameId, uint256 blockIndex, bytes32 salt) external {
    Game storage g = games[gameId];
    require(g.inProgress, "not live");
    require(msg.sender == currentPlayer(gameId), "not your turn");
    require(block.number <= g.turnDeadline, "deadline passed");

    bytes32 expected = keccak256(abi.encode(blockIndex, salt));
    require(lastCommit[gameId][msg.sender] == expected, "bad reveal");
    require(blockIndex < g.blocksTotal, "bad index");
    require(((g.towerBitmap >> blockIndex) & 1) == 1, "already removed");

    // clear bit & increment turn
    g.towerBitmap &= ~(uint256(1) << blockIndex);
    g.turnCount += 1;

    bool collapsed = (g.turnCount == g.collapseTurn);
    if (collapsed) {
      // loser is current revealer
      g.inProgress = false;
      g.loser = msg.sender;

      // winner = lastSafeMiner if any, else previous player in turn order
      if (g.lastSafeMiner != address(0)) {
        g.winner = g.lastSafeMiner;
      } else {
        uint len = g.players.length;
        uint prevIdx = (g.currentPlayerIdx + len - 1) % len;
        g.winner = g.players[prevIdx];
      }

      // award points: survivors +10, last safe mover +2 extra
      for (uint i = 0; i < g.players.length; i++) {
        address p = g.players[i];
        if (p != g.loser) {
          uint add = 10;
          if (p == g.winner) add += 2;
          lifetimePoints[p] += add;
          emit PointsAwarded(gameId, p, add);
        }
      }

      emit MoveRevealed(gameId, msg.sender, blockIndex, true);
      emit GameEnded(gameId, g.loser, g.winner);
    } else {
      // safe move
      lifetimePoints[msg.sender] += 1;
      emit PointsAwarded(gameId, msg.sender, 1);
      g.lastSafeMiner = msg.sender; // track for winner
      // advance turn
      g.currentPlayerIdx = (g.currentPlayerIdx + 1) % g.players.length;
      g.turnDeadline = block.number + g.turnWindow;
      emit MoveRevealed(gameId, msg.sender, blockIndex, false);
    }

    // consume commit
    lastCommit[gameId][msg.sender] = bytes32(0);
  }

  function chooseCharity(uint256 gameId, address to) external {
    Game storage g = games[gameId];
    require(!g.inProgress && g.loser != address(0), "game not ended");
    require(msg.sender == g.winner, "only winner");
    require(g.charityMode, "charity off");
    require(!g.charityChosen, "already chosen");
    uint256 amt = g.pooledFake;
    g.pooledFake = 0;
    g.charityChosen = true;
    if (amt > 0) {
      require(fake.transfer(to, amt), "xfer fail");
    }
    emit CharityRouted(gameId, to, amt, msg.sender);
  }

  function skipTurn(uint256 gameId) external {
    Game storage g = games[gameId];
    require(g.inProgress, "not live");
    require(block.number > g.turnDeadline, "not expired");
    address skipped = currentPlayer(gameId);
    g.currentPlayerIdx = (g.currentPlayerIdx + 1) % g.players.length;
    g.turnDeadline = block.number + g.turnWindow;
    emit TurnSkipped(gameId, msg.sender, skipped);
  }
}
```

---

## 🧪 Tests to add/adjust
- **Winner = last safe mover:** simulate N=5, set collapseTurn=3, ensure the revealer of move 2 is winner when move 3 collapses.
- **Edge case collapse on first move:** ensure previous player is winner (wrap-around).
- **chooseCharity:** callable only by winner; idempotent; transfers pooled FakeToken; zeroes state; emits event.
- **No charityMode:** `chooseCharity` reverts.

---

## 🖥️ Frontend Adjustments
- On game end, show **Loser** and **Winner (Champion)** clearly.
- If Charity Mode:
  - If you’re the winner, show a **“Choose Charity”** input & button (address or pick from quick presets).
  - After submit, show a success banner and the routed amount from `CharityRouted` event.
- Leaderboard highlights the Champion with a small extra bonus (+2 by default).

---

## ✅ TL;DR
- Winner is the **last safe mover** (IRL Jenga feel).  
- **Winner picks charity** post-collapse; contract forwards **fake testnet tokens** there.  
- Everything stays **testnet-only** with **no monetary value** to keep it non-gambling and showcase crypto-native mechanics.
