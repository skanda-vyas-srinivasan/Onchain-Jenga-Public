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
    address creator;
    address[] invitedPlayers;  // Players invited to join
    address[] joinedPlayers;   // Players who have actually joined
    uint256 maxPlayers;
    uint256 currentPlayerIdx;
    uint256 blocksTotal;
    uint256 turnCount;
    bytes32 seed;
    uint256 turnDeadline;
    uint256 turnWindow;
    uint256 towerBitmap;   // N <= 256
    uint256 riskyBlocksBitmap; // Bitmap of risky blocks (20-50% flagged at start)
    bool inProgress;
    bool isWaitingForPlayers;  // Game is waiting for players to join
    address loser;
    address winner;
    address lastSafeMiner;
    address charity;
    uint256 pooledFake;
    bool charityMode;
    uint256 fakeDepositPerPlayer; // Store deposit amount
    bool charityChosen;
  }

  event GameCreated(uint256 indexed gameId, uint256 N, address creator, address[] invitedPlayers);
  event PlayerJoined(uint256 indexed gameId, address indexed player);
  event GameReady(uint256 indexed gameId); // All players joined, ready to start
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
    address[] calldata invitedPlayers,
    uint256 turnWindow,
    bool charityMode,
    uint256 fakeDepositPerPlayer
  ) external returns (uint256 gameId) {
    require(N > 1 && N <= 256, "N out of range");
    require(invitedPlayers.length >= 1, "need invited players");
    require(turnWindow >= 3, "short window");

    gameId = ++nextGameId;
    Game storage g = games[gameId];
    g.id = gameId;
    g.creator = msg.sender;
    g.blocksTotal = N;
    g.invitedPlayers = invitedPlayers;
    g.maxPlayers = invitedPlayers.length + 1; // +1 for creator
    g.turnWindow = turnWindow;
    g.currentPlayerIdx = 0;
    g.turnCount = 0;
    g.towerBitmap = (N == 256) ? type(uint256).max : ((uint256(1) << N) - 1);
    g.charityMode = charityMode;
    g.fakeDepositPerPlayer = fakeDepositPerPlayer;
    g.isWaitingForPlayers = true;
    
    // Handle creator's deposit if charity mode
    if (charityMode && fakeDepositPerPlayer > 0) {
      require(fake.transferFrom(msg.sender, address(this), fakeDepositPerPlayer), "creator deposit fail");
      g.pooledFake += fakeDepositPerPlayer;
    }
    
    // Creator automatically joins the game
    g.joinedPlayers.push(msg.sender);

    emit GameCreated(gameId, N, msg.sender, invitedPlayers);
  }

  function joinGame(uint256 gameId) external {
    Game storage g = games[gameId];
    require(g.isWaitingForPlayers, "game not open for joining");
    require(g.joinedPlayers.length < g.maxPlayers, "game full");
    
    // Check if player is invited
    bool isInvited = false;
    for (uint i = 0; i < g.invitedPlayers.length; i++) {
      if (g.invitedPlayers[i] == msg.sender) {
        isInvited = true;
        break;
      }
    }
    require(isInvited, "not invited to this game");
    
    // Check if already joined
    for (uint i = 0; i < g.joinedPlayers.length; i++) {
      require(g.joinedPlayers[i] != msg.sender, "already joined");
    }
    
    // Handle charity mode deposit
    if (g.charityMode && g.fakeDepositPerPlayer > 0) {
      require(fake.transferFrom(msg.sender, address(this), g.fakeDepositPerPlayer), "deposit fail");
      g.pooledFake += g.fakeDepositPerPlayer;
    }
    
    // Add player to joined list
    g.joinedPlayers.push(msg.sender);
    emit PlayerJoined(gameId, msg.sender);
    
    // Check if game is ready to start
    if (g.joinedPlayers.length == g.maxPlayers) {
      g.isWaitingForPlayers = false;
      emit GameReady(gameId);
    }
  }

  function setSeedAndStart(uint256 gameId, bytes32 seed) external {
    Game storage g = games[gameId];
    require(!g.inProgress && g.seed == bytes32(0), "already started");
    require(!g.isWaitingForPlayers, "waiting for players");
    require(g.joinedPlayers.length == g.maxPlayers, "not all players joined");
    require(msg.sender == g.creator, "only creator can start");
    require(g.blocksTotal > 0, "bad game");
    
    bytes32 finalSeed = keccak256(abi.encode(seed, block.prevrandao, block.number));
    g.seed = finalSeed;
    
    // Generate risky blocks (20-50% of total blocks)
    g.riskyBlocksBitmap = generateRiskyBlocks(finalSeed, g.blocksTotal);
    
    g.inProgress = true;
    g.turnDeadline = block.number + g.turnWindow;
    emit GameStarted(gameId);
  }

  function currentPlayer(uint256 gameId) public view returns (address) {
    Game storage g = games[gameId];
    return g.joinedPlayers[g.currentPlayerIdx];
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

    bool collapsed = shouldTowerCollapse(gameId, blockIndex, salt);
    if (collapsed) {
      // loser is current revealer
      g.inProgress = false;
      g.loser = msg.sender;

      // winner = lastSafeMiner if any, else previous player in turn order
      if (g.lastSafeMiner != address(0)) {
        g.winner = g.lastSafeMiner;
      } else {
        uint len = g.joinedPlayers.length;
        uint prevIdx = (g.currentPlayerIdx + len - 1) % len;
        g.winner = g.joinedPlayers[prevIdx];
      }

      // award points: survivors +10, last safe mover +2 extra
      for (uint i = 0; i < g.joinedPlayers.length; i++) {
        address p = g.joinedPlayers[i];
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
      g.currentPlayerIdx = (g.currentPlayerIdx + 1) % g.joinedPlayers.length;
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
    g.currentPlayerIdx = (g.currentPlayerIdx + 1) % g.joinedPlayers.length;
    g.turnDeadline = block.number + g.turnWindow;
    emit TurnSkipped(gameId, msg.sender, skipped);
  }

  function expireInactiveGame(uint256 gameId) external {
    Game storage g = games[gameId];
    require(g.id != 0, "game not found");
    require(!g.inProgress || g.isWaitingForPlayers, "game is active");
    
    // Game is expired if:
    // 1. Waiting for players for more than 1000 blocks (~3+ hours)
    // 2. OR in progress but turn deadline passed by more than 1000 blocks
    bool isExpired = false;
    
    if (g.isWaitingForPlayers) {
      // Rough check: if game was created long ago and still waiting
      isExpired = true; // Allow anyone to expire waiting games
    } else if (g.inProgress && block.number > g.turnDeadline + 1000) {
      // Turn deadline passed by a lot
      isExpired = true;
    }
    
    require(isExpired, "game not expired");
    
    // Mark game as completed with no winner/loser (expired)
    g.inProgress = false;
    g.isWaitingForPlayers = false;
    // Don't set winner/loser - leave as zero addresses to indicate expiry
    
    // Return charity funds if any
    if (g.charityMode && g.pooledFake > 0) {
      // Return funds proportionally to players who joined
      uint256 refundPerPlayer = g.pooledFake / g.joinedPlayers.length;
      for (uint i = 0; i < g.joinedPlayers.length; i++) {
        if (refundPerPlayer > 0) {
          fake.transfer(g.joinedPlayers[i], refundPerPlayer);
        }
      }
      g.pooledFake = 0;
    }
    
    emit GameEnded(gameId, address(0), address(0)); // Zero addresses = expired
  }

  // Helper functions for frontend
  function getGame(uint256 gameId) external view returns (Game memory) {
    return games[gameId];
  }

  function getGamePlayers(uint256 gameId) external view returns (address[] memory) {
    return games[gameId].joinedPlayers;
  }
  
  function getInvitedPlayers(uint256 gameId) external view returns (address[] memory) {
    return games[gameId].invitedPlayers;
  }
  
  function getJoinedPlayers(uint256 gameId) external view returns (address[] memory) {
    return games[gameId].joinedPlayers;
  }
  
  function isGameWaitingForPlayers(uint256 gameId) external view returns (bool) {
    return games[gameId].isWaitingForPlayers;
  }

  function isBlockRemoved(uint256 gameId, uint256 blockIndex) external view returns (bool) {
    Game storage g = games[gameId];
    return ((g.towerBitmap >> blockIndex) & 1) == 0;
  }

  function getGameRiskyBlocks(uint256 gameId) external view returns (uint256) {
    return games[gameId].riskyBlocksBitmap;
  }

  // ===== NEW PROBABILITY-BASED COLLAPSE SYSTEM =====

  /**
   * Generate risky blocks bitmap (20-50% of total blocks flagged as risky)
   */
  function generateRiskyBlocks(bytes32 seed, uint256 totalBlocks) internal pure returns (uint256) {
    uint256 riskyBitmap = 0;
    
    // Determine percentage of risky blocks (20-50%)
    uint256 seedValue = uint256(seed);
    uint256 riskyPercentage = 20 + (seedValue % 31); // 20% to 50%
    uint256 riskyCount = (totalBlocks * riskyPercentage) / 100;
    
    // Randomly select which blocks are risky
    for (uint256 i = 0; i < riskyCount; i++) {
      uint256 blockIndex;
      uint256 attempts = 0;
      
      // Find an unused block index (with safety limit)
      do {
        seedValue = uint256(keccak256(abi.encode(seedValue, i, attempts)));
        blockIndex = seedValue % totalBlocks;
        attempts++;
      } while (((riskyBitmap >> blockIndex) & 1) == 1 && attempts < 100);
      
      if (attempts < 100) {
        riskyBitmap |= (uint256(1) << blockIndex);
      }
    }
    
    return riskyBitmap;
  }

  /**
   * Calculate collapse probability for removing a specific block
   * Returns probability as basis points (0-10000, where 10000 = 100%)
   */
  function calculateCollapseProbability(uint256 gameId, uint256 blockIndex) public view returns (uint256) {
    Game storage g = games[gameId];
    
    // Base probability increases with each block removed (starts very low)
    uint256 baseRisk = (g.blocksTotal - countSetBits(g.towerBitmap)) * 5; // 0.05% per removed block
    
    // Risky block bonus (adds significant risk)
    uint256 riskyBonus = isBlockRisky(gameId, blockIndex) ? 200 : 0; // +2% for risky blocks
    
    // Row stability analysis - ratio-based exponential scaling
    (uint256 singleRows, uint256 doubleRows) = analyzeRowStability(gameId);
    uint256 stabilityPenalty = calculateStructuralInstability(gameId, singleRows, doubleRows, blockIndex);
    
    // Position weight (bottom blocks more dangerous)
    uint256 positionWeight = calculatePositionWeight(blockIndex, g.blocksTotal);
    
    // Current row type risk
    uint256 currentRowRisk = calculateCurrentRowRisk(gameId, blockIndex);
    
    // Check for instant collapse conditions (center + side removed)
    if (wouldCauseInstantCollapse(gameId, blockIndex)) {
      return 10000; // 100% collapse probability
    }
    
    // Sum all factors (capped at 95% to maintain some luck)
    uint256 totalProbability = baseRisk + riskyBonus + stabilityPenalty + positionWeight + currentRowRisk;
    return totalProbability > 9500 ? 9500 : totalProbability;
  }

  /**
   * Check if a block is marked as risky
   */
  function isBlockRisky(uint256 gameId, uint256 blockIndex) public view returns (bool) {
    Game storage g = games[gameId];
    return ((g.riskyBlocksBitmap >> blockIndex) & 1) == 1;
  }

  /**
   * Analyze tower stability by counting single and double block rows
   */
  function analyzeRowStability(uint256 gameId) public view returns (uint256 singleRows, uint256 doubleRows) {
    Game storage g = games[gameId];
    uint256 bitmap = g.towerBitmap;
    
    singleRows = 0;
    doubleRows = 0;
    
    // Analyze each row (3 blocks per row)
    for (uint256 row = 0; row * 3 < g.blocksTotal; row++) {
      uint256 blocksInRow = 0;
      
      // Count remaining blocks in this row
      for (uint256 pos = 0; pos < 3 && (row * 3 + pos) < g.blocksTotal; pos++) {
        uint256 blockIndex = row * 3 + pos;
        if (((bitmap >> blockIndex) & 1) == 1) {
          blocksInRow++;
        }
      }
      
      if (blocksInRow == 1) {
        singleRows++;
      } else if (blocksInRow == 2) {
        doubleRows++;
      }
      // blocksInRow == 3 is stable, no penalty
    }
  }

  /**
   * Calculate position weight based on distance from bottom
   * Bottom blocks are more critical than top blocks
   */
  function calculatePositionWeight(uint256 blockIndex, uint256 totalBlocks) internal pure returns (uint256) {
    uint256 rowNumber = blockIndex / 3;
    uint256 totalRows = (totalBlocks + 2) / 3; // Round up
    
    // Bottom rows are more critical (exponential weight)
    if (rowNumber == 0) return 400; // Bottom row: +4%
    if (rowNumber == 1) return 250; // Second row: +2.5%
    if (rowNumber == 2) return 150; // Third row: +1.5%
    if (rowNumber < totalRows / 2) return 75; // Lower half: +0.75%
    
    return 0; // Upper half: no position penalty
  }

  /**
   * Calculate risk based on current row type and position
   */
  function calculateCurrentRowRisk(uint256 gameId, uint256 blockIndex) internal view returns (uint256) {
    Game storage g = games[gameId];
    uint256 bitmap = g.towerBitmap;
    uint256 rowNumber = blockIndex / 3;
    uint256 positionInRow = blockIndex % 3; // 0=left, 1=center, 2=right
    
    // Count current blocks in this row
    uint256 blocksInRow = 0;
    for (uint256 pos = 0; pos < 3; pos++) {
      uint256 idx = rowNumber * 3 + pos;
      if (idx < g.blocksTotal && ((bitmap >> idx) & 1) == 1) {
        blocksInRow++;
      }
    }
    
    // Risk based on what the row will become after removal
    if (blocksInRow == 3) {
      // Triple row -> double row
      if (positionInRow == 1) return 0; // Center removal is safest
      return 25; // Side removal is slightly riskier: +0.25%
    } else if (blocksInRow == 2) {
      // Double row -> single row: +0.75%
      return 75;
    } else if (blocksInRow == 1) {
      // Single row -> empty row: +1.5%
      return 150;
    }
    
    return 0;
  }

  /**
   * Check if removing this block would cause instant collapse
   * (center + side removed from same row)
   */
  function wouldCauseInstantCollapse(uint256 gameId, uint256 blockIndex) internal view returns (bool) {
    Game storage g = games[gameId];
    uint256 bitmap = g.towerBitmap;
    uint256 rowNumber = blockIndex / 3;
    uint256 positionInRow = blockIndex % 3;
    
    // Check blocks in the same row
    bool leftExists = false;
    bool centerExists = false;
    bool rightExists = false;
    
    for (uint256 pos = 0; pos < 3; pos++) {
      uint256 idx = rowNumber * 3 + pos;
      if (idx < g.blocksTotal && idx != blockIndex && ((bitmap >> idx) & 1) == 1) {
        if (pos == 0) leftExists = true;
        else if (pos == 1) centerExists = true;
        else if (pos == 2) rightExists = true;
      }
    }
    
    // If removing this block would leave center + side combination removed, collapse
    if (positionInRow == 0) { // Removing left
      return !centerExists; // Center already gone = instant collapse
    } else if (positionInRow == 1) { // Removing center
      return !leftExists || !rightExists; // ANY side already gone = instant collapse
    } else { // Removing right
      return !centerExists; // Center already gone = instant collapse
    }
  }

  /**
   * Calculate structural instability based on ratio of single/double rows to total rows
   * Uses exponential scaling - higher ratios become exponentially more dangerous
   */
  function calculateStructuralInstability(
    uint256 gameId, 
    uint256 singleRows, 
    uint256 doubleRows, 
    uint256 blockIndex
  ) internal view returns (uint256) {
    Game storage g = games[gameId];
    uint256 totalRows = (g.blocksTotal + 2) / 3; // Round up
    
    if (totalRows == 0) return 0;
    
    // Calculate instability ratio (basis points: 0-10000)
    uint256 singleRowRatio = (singleRows * 10000) / totalRows;
    uint256 doubleRowRatio = (doubleRows * 10000) / totalRows;
    
    // Exponential scaling for single rows: EXTREMELY aggressive for realistic physics
    // Examples: 12% ratio -> ~2000 bp (20%), 25% ratio -> ~5000 bp (50%), 50% ratio -> ~9000 bp (90%)
    uint256 singlePenalty = 0;
    if (singleRowRatio > 0) {
      // SUPER AGGRESSIVE: ratio^1.3 * 1000 for massive base penalties
      uint256 ratioPower13 = (singleRowRatio * singleRowRatio * isqrt(singleRowRatio)) / (10000 * 100);
      singlePenalty = (ratioPower13 * 1000) / 100; // Massive scaling
    }
    
    // Linear scaling for double rows: also more aggressive
    uint256 doublePenalty = (doubleRowRatio * 100) / 10000; // Increased from 30 to 100
    
    // Proximity-based amplification: nearby weak rows create instability fields
    uint256 proximityAmplification = calculateProximityAmplification(gameId);
    
    // Bottom-heavy weighting: single rows near bottom are exponentially worse
    uint256 positionMultiplier = calculateBottomWeighting(gameId, blockIndex, singleRows);
    
    // Combine all factors: base penalty * proximity amplification * position weighting
    uint256 basePenalty = singlePenalty + doublePenalty;
    return (basePenalty * proximityAmplification * positionMultiplier) / 10000;
  }

  /**
   * Calculate proximity amplification based on instability field interactions
   * Nearby weak rows create amplifying stress concentration zones
   */
  function calculateProximityAmplification(uint256 gameId) internal view returns (uint256) {
    Game storage g = games[gameId];
    uint256 totalRows = (g.blocksTotal + 2) / 3;
    uint256 bitmap = g.towerBitmap;
    
    // Build array of weak row data
    uint256[] memory weakRows = new uint256[](totalRows);
    uint256[] memory weaknessScores = new uint256[](totalRows);
    uint256 weakRowCount = 0;
    
    // Identify weak rows and calculate their weakness scores
    for (uint256 row = 0; row < totalRows && row * 3 < g.blocksTotal; row++) {
      uint256 blocksInRow = 0;
      
      // Count remaining blocks in this row
      for (uint256 pos = 0; pos < 3 && (row * 3 + pos) < g.blocksTotal; pos++) {
        uint256 idx = row * 3 + pos;
        if (((bitmap >> idx) & 1) == 1) {
          blocksInRow++;
        }
      }
      
      if (blocksInRow <= 2) { // Single or double row = weak
        weakRows[weakRowCount] = row;
        // Weakness score: 100 for single, 30 for double
        weaknessScores[weakRowCount] = blocksInRow == 1 ? 100 : 30;
        weakRowCount++;
      }
    }
    
    if (weakRowCount <= 1) return 100; // No proximity effects with 0-1 weak rows
    
    uint256 totalProximityPenalty = 0;
    
    // Calculate proximity interactions between all pairs of weak rows
    for (uint256 i = 0; i < weakRowCount; i++) {
      for (uint256 j = i + 1; j < weakRowCount; j++) {
        uint256 distance = weakRows[j] - weakRows[i]; // j > i guaranteed
        
        if (distance <= 4) { // Proximity threshold: within 4 rows
          // Amplification decreases with distance: 1/(distance + 0.3)
          // Adjacent rows (distance=1): 1.43x amplification
          // 2 rows apart: 0.83x amplification  
          // 3 rows apart: 0.59x amplification
          // 4 rows apart: 0.44x amplification
          uint256 amplificationFactor = 1000 / (distance * 100 + 30); // Scale by 100 for precision
          
          // Combined weakness creates proximity penalty
          uint256 combinedWeakness = (weaknessScores[i] + weaknessScores[j]) / 2;
          uint256 proximityContribution = (combinedWeakness * amplificationFactor) / 100;
          
          totalProximityPenalty += proximityContribution;
        }
      }
    }
    
    // Convert proximity penalty to amplification multiplier
    // Base amplification: 100 (1x)
    // Additional amplification based on proximity interactions
    // Cap at 500 (5x amplification) to keep it probabilistic
    uint256 amplification = 100 + (totalProximityPenalty * 2); // Scale proximity penalty
    return amplification > 500 ? 500 : amplification;
  }

  /**
   * Calculate bottom-heavy weighting for structural instability
   * Single rows near the bottom contribute exponentially more risk
   */
  function calculateBottomWeighting(
    uint256 gameId,
    uint256, // blockIndex - unused but kept for interface consistency
    uint256 singleRows
  ) internal view returns (uint256) {
    if (singleRows == 0) return 100;
    
    Game storage g = games[gameId];
    uint256 totalRows = (g.blocksTotal + 2) / 3;
    uint256 bitmap = g.towerBitmap;
    
    uint256 totalWeight = 0;
    uint256 bottomWeightSum = 0;
    
    // Analyze each row to weight single rows by their distance from bottom
    for (uint256 row = 0; row * 3 < g.blocksTotal; row++) {
      uint256 blocksInRow = 0;
      
      // Count remaining blocks in this row
      for (uint256 pos = 0; pos < 3 && (row * 3 + pos) < g.blocksTotal; pos++) {
        uint256 idx = row * 3 + pos;
        if (((bitmap >> idx) & 1) == 1) {
          blocksInRow++;
        }
      }
      
      if (blocksInRow == 1) {
        // Weight: (distance from top + 1)^2
        // Bottom rows get exponentially higher weight
        uint256 distanceFromTop = totalRows - row;
        uint256 rowWeight = distanceFromTop * distanceFromTop;
        
        totalWeight += rowWeight;
        bottomWeightSum += rowWeight;
      }
    }
    
    if (totalWeight == 0) return 100;
    
    // Return multiplier based on how bottom-heavy the single rows are
    // Range: 100 (no multiplier) to 400 (4x multiplier for very bottom-heavy)
    return 100 + (bottomWeightSum * 300) / (totalRows * totalRows * singleRows);
  }

  /**
   * Integer square root approximation for position calculations
   */
  function isqrt(uint256 x) internal pure returns (uint256) {
    if (x == 0) return 0;
    uint256 z = (x + 1) / 2;
    uint256 y = x;
    while (z < y) {
      y = z;
      z = (x / z + z) / 2;
    }
    return y;
  }

  /**
   * Count number of set bits in a bitmap (number of remaining blocks)
   */
  function countSetBits(uint256 bitmap) internal pure returns (uint256) {
    uint256 count = 0;
    while (bitmap != 0) {
      count += bitmap & 1;
      bitmap >>= 1;
    }
    return count;
  }

  /**
   * Determine if tower collapses based on probability
   */
  function shouldTowerCollapse(uint256 gameId, uint256 blockIndex, bytes32 salt) internal view returns (bool) {
    uint256 probability = calculateCollapseProbability(gameId, blockIndex);
    
    // Generate deterministic random number from game state + salt
    bytes32 randomSource = keccak256(abi.encode(games[gameId].seed, games[gameId].turnCount, blockIndex, salt));
    uint256 randomValue = uint256(randomSource) % 10000; // 0-9999
    
    return randomValue < probability;
  }
}