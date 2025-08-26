import { useState, useEffect } from "react"
import { ethers } from "ethers"
import { useWeb3 } from "../hooks/useWeb3"
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI } from "../contracts/contracts"
import TowerView from "./TowerView"
import CharitySelection from "./CharitySelection"

const GameView = ({ gameId, onBack }) => {
  const { signer } = useWeb3()
  const [game, setGame] = useState(null)
  const [loading, setLoading] = useState(true)
  const [gameNotFound, setGameNotFound] = useState(false)
  const [currentUser, setCurrentUser] = useState("")
  const [autoRefreshing, setAutoRefreshing] = useState(false)
  
  const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000"

  useEffect(() => {
    loadGame()
    getCurrentUser()

    // Set up real-time blockchain event listeners
    if (signer) {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Real-time event handlers with instant updates
      const handleMoveCommitted = async (eventGameId, player) => {
        if (Number(eventGameId) === Number(gameId)) {
          console.log("INSTANT: Move committed by", player)
          setAutoRefreshing(true)
          await loadGame()
          setAutoRefreshing(false)
        }
      }

      const handleMoveRevealed = async (eventGameId, player, blockIndex, collapsed) => {
        if (Number(eventGameId) === Number(gameId)) {
          console.log("INSTANT: Move revealed by", player, "block", blockIndex, "collapsed:", collapsed)
          setAutoRefreshing(true)
          await loadGame()
          setAutoRefreshing(false)
        }
      }

      const handleGameEnded = async (eventGameId, loser, winner) => {
        if (Number(eventGameId) === Number(gameId)) {
          console.log("INSTANT: Game ended! Winner:", winner, "Loser:", loser)
          setAutoRefreshing(true)
          await loadGame()
          setAutoRefreshing(false)
        }
      }

      const handlePlayerJoined = async (eventGameId, player) => {
        if (Number(eventGameId) === Number(gameId)) {
          console.log("INSTANT: Player joined:", player)
          setAutoRefreshing(true)
          await loadGame()
          setAutoRefreshing(false)
        }
      }

      const handleTurnSkipped = async (eventGameId, skipper, skippedPlayer) => {
        if (Number(eventGameId) === Number(gameId)) {
          console.log("INSTANT: Turn skipped by", skipper, "for", skippedPlayer)
          setAutoRefreshing(true)
          await loadGame()
          setAutoRefreshing(false)
        }
      }

      // Listen to all relevant events for instant updates
      blockMiner.on("MoveCommitted", handleMoveCommitted)
      blockMiner.on("MoveRevealed", handleMoveRevealed)
      blockMiner.on("GameEnded", handleGameEnded)
      blockMiner.on("PlayerJoined", handlePlayerJoined)
      blockMiner.on("TurnSkipped", handleTurnSkipped)

      // Fallback: Light polling every 15 seconds as backup
      const backupInterval = setInterval(async () => {
        await loadGame()
      }, 15000)

      // Cleanup function
      return () => {
        clearInterval(backupInterval)
        blockMiner.off("MoveCommitted", handleMoveCommitted)
        blockMiner.off("MoveRevealed", handleMoveRevealed)
        blockMiner.off("GameEnded", handleGameEnded)
        blockMiner.off("PlayerJoined", handlePlayerJoined)
        blockMiner.off("TurnSkipped", handleTurnSkipped)
      }
    }
  }, [gameId, signer])

  const getCurrentUser = async () => {
    if (signer) {
      const address = await signer.getAddress()
      setCurrentUser(address)
    }
  }

  const loadGame = async () => {
    if (!signer) {
      setLoading(false)
      return
    }

    setGameNotFound(false) // Reset not found state
    try {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Check if game exists first
      const gameData = await blockMiner.getGame(gameId)

      if (!gameData || Number(gameData.id) === 0) {
        console.error("Game not found:", gameId)
        setGameNotFound(true)
        setLoading(false)
        return
      }

      const players = await blockMiner.getJoinedPlayers(gameId)

      // Convert BigInt values to regular numbers for display
      // Access by index since struct field names aren't available
      const processedGame = {
        id: Number(gameData[0]), // id
        creator: gameData[1], // creator
        invitedPlayers: gameData[2], // invitedPlayers
        joinedPlayers: players, // use the separate call result
        maxPlayers: Number(gameData[4]), // maxPlayers
        currentPlayerIdx: Number(gameData[5]), // currentPlayerIdx
        blocksTotal: Number(gameData[6]), // blocksTotal
        turnCount: Number(gameData[7]), // turnCount
        collapseTurn: Number(gameData[8]), // collapseTurn
        seed: gameData[9], // seed
        turnDeadline: Number(gameData[10]), // turnDeadline
        turnWindow: Number(gameData[11]), // turnWindow
        towerBitmap: gameData[12], // towerBitmap
        inProgress: Boolean(gameData[13]), // inProgress
        isWaitingForPlayers: Boolean(gameData[14]), // isWaitingForPlayers
        loser: gameData[15], // loser
        winner: gameData[16], // winner
        lastSafeMiner: gameData[17], // lastSafeMiner
        charity: gameData[18], // charity
        pooledFake: gameData[19].toString(), // pooledFake
        charityMode: Boolean(gameData[20]), // charityMode
        fakeDepositPerPlayer: gameData[21].toString(), // fakeDepositPerPlayer
        charityChosen: Boolean(gameData[22]), // charityChosen
        players: players, // for convenience
      }

      
      setGame(processedGame)
    } catch (error) {
      console.error("Error loading game:", error)
      alert(`Game ${gameId} not found or error loading game`)
    } finally {
      setLoading(false)
    }
  }

  const startGame = async () => {
    try {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Generate random seed
      const randomSeed = ethers.randomBytes(32)

      const tx = await blockMiner.setSeedAndStart(gameId, randomSeed)
      await tx.wait()

      await loadGame()
    } catch (error) {
      console.error("Error starting game:", error)
      alert("Failed to start game: " + error.message)
    }
  }

  if (loading) {
    return <div className="loading">Loading game...</div>
  }

  if (gameNotFound) {
    return <div className="error">Game not found</div>
  }

  if (!game) {
    return <div className="loading">Loading game...</div>
  }

  const isCurrentPlayerTurn = game.inProgress && game.players[Number(game.currentPlayerIdx)] === currentUser

  return (
    <div className={`game-view page-content ${autoRefreshing ? 'component-loading' : ''}`}>
      <div className="game-view-header">
        <button onClick={onBack} className="back-btn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m15 18-6-6 6-6" />
          </svg>
          Back to Dashboard
        </button>
        <div className="game-title">
          <h2>Game #{gameId}</h2>
          {autoRefreshing && (
            <div className="sync-indicator">
              <div className="sync-spinner"></div>
              <span>Syncing...</span>
            </div>
          )}
        </div>
      </div>

      <div className="game-info-grid">
        <div className="status-card">
          <h3 className="card-title">Game Status</h3>
          <div className="status-content">
            {game.inProgress ? (
              <div className="status-active">
                <div className="status-icon"></div>
                <span>In Progress</span>
              </div>
            ) : game.isWaitingForPlayers ? (
              <div className="status-waiting">
                <div className="status-icon"></div>
                <span>Waiting for Players</span>
              </div>
            ) : game.loser && game.loser !== ZERO_ADDRESS && !game.inProgress ? (
              <div className="status-ended">
                <div className="status-icon"></div>
                <span>Game Over</span>
              </div>
            ) : (
              <div className="status-ready">
                <div className="status-icon"></div>
                <span>Ready to Start</span>
              </div>
            )}

            {game.inProgress && (
              <div className="current-turn">
                <span className="turn-label">Current Turn:</span>
                <span className={`turn-player ${isCurrentPlayerTurn ? "your-turn" : ""}`}>
                  {isCurrentPlayerTurn ? "Your Turn!" : `Player ${game.currentPlayerIdx + 1}`}
                </span>
              </div>
            )}

            {game.isWaitingForPlayers && (
              <div className="waiting-info">Waiting for {game.maxPlayers - game.players.length} more players</div>
            )}
          </div>
        </div>

        <div className="details-card">
          <h3 className="card-title">Game Details</h3>
          <div className="details-grid">
            <div className="detail-item">
              <span className="detail-label">Tower Size</span>
              <span className="detail-value">{Number(game.blocksTotal)} blocks</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Players</span>
              <span className="detail-value">{game.players.length}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Turn</span>
              <span className="detail-value">#{Number(game.turnCount)}</span>
            </div>
            {game.charityMode && (
              <div className="detail-item charity-pool">
                <span className="detail-label">Charity Pool</span>
                <span className="detail-value">{ethers.formatEther(game.pooledFake)} JFT</span>
              </div>
            )}
          </div>
        </div>

      </div>

      {!game.inProgress &&
        (game.seed === "0x0000000000000000000000000000000000000000000000000000000000000000" ||
          Number(game.seed) === 0) &&
        !game.isWaitingForPlayers && (
          <div className="game-start-card">
            <h3>Ready to Begin!</h3>
            <p>All players have joined. Start the game when ready.</p>
            <button onClick={startGame} className="start-game-btn">
              Start Game
            </button>
          </div>
        )}

      {(game.inProgress || (game.loser && game.loser !== ZERO_ADDRESS && game.seed !== "0x0000000000000000000000000000000000000000000000000000000000000000" && Number(game.seed) !== 0)) && (
        <>
          <div className="game-play-area">
            <TowerView gameId={gameId} game={game} isYourTurn={isCurrentPlayerTurn} onMoveComplete={loadGame} currentUser={currentUser} />
          </div>
          
          <div className="players-card">
            <h4 className="card-title">Players</h4>
            <div className="players-grid">
              {game.players.map((player, index) => (
                <div key={player} className={`player-card ${player === currentUser ? "current-user" : ""}`}>
                  <div className="player-avatar"></div>
                  <div className="player-info">
                    <span className="player-name">{player === currentUser ? "You" : `Player ${index + 1}`}</span>
                    <span className="player-address">{formatAddress(player)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {!game.inProgress && game.charityMode && (
        <>
          {game.loser && game.loser !== ZERO_ADDRESS && game.winner === currentUser && (
            <div className="game-end-card">
              <h3>You Win! 🎉</h3>
              <div className="game-results">
                <div className="result-item loser">
                  <span className="result-label">Loser:</span>
                  <span className="result-value">{formatAddress(game.loser)}</span>
                </div>
                <div className="result-item winner">
                  <span className="result-label">Winner:</span>
                  <span className="result-value">{formatAddress(game.winner)}</span>
                </div>
              </div>

              {!game.charityChosen && (
                <div className="charity-progress">
                  <span>🚧 Charity selection - Work in progress</span>
                </div>
              )}

              {game.charityChosen && (
                <div className="charity-completed">
                  <span>Charity donation completed!</span>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )

  function formatAddress(addr) {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }
}

export default GameView
