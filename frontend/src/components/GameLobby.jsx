"use client"

import { useState, useEffect } from "react"
import { ethers } from "ethers"
import { useWeb3 } from "../hooks/useWeb3"
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI, FAKE_TOKEN_ABI } from "../contracts/contracts"

const GameLobby = ({ onJoinGame, onBack }) => {
  const { signer, account } = useWeb3()
  const [pendingGames, setPendingGames] = useState([])
  const [loading, setLoading] = useState(true)
  const [joiningGame, setJoiningGame] = useState(null)

  useEffect(() => {
    if (signer) {
      loadPendingGames()

      // Listen for new games and player joins
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      const handleGameCreated = () => {
        loadPendingGames()
      }

      const handlePlayerJoined = () => {
        loadPendingGames()
      }

      blockMiner.on("GameCreated", handleGameCreated)
      blockMiner.on("PlayerJoined", handlePlayerJoined)
      blockMiner.on("GameReady", handleGameCreated)

      return () => {
        blockMiner.off("GameCreated", handleGameCreated)
        blockMiner.off("PlayerJoined", handlePlayerJoined)
        blockMiner.off("GameReady", handleGameCreated)
      }
    }
  }, [signer])

  const loadPendingGames = async () => {
    if (!signer) return

    try {
      setLoading(true)
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Get recent GameCreated events (last 1000 blocks)
      const currentBlock = await signer.provider.getBlockNumber()
      const fromBlock = Math.max(0, currentBlock - 1000)

      const filter = blockMiner.filters.GameCreated()
      const events = await blockMiner.queryFilter(filter, fromBlock)

      const games = []

      for (const event of events) {
        const gameId = event.args[0].toString()

        try {
          const game = await blockMiner.getGame(gameId)
          const isWaiting = await blockMiner.isGameWaitingForPlayers(gameId)

          if (isWaiting) {
            const invitedPlayers = await blockMiner.getInvitedPlayers(gameId)
            const joinedPlayers = await blockMiner.getJoinedPlayers(gameId)

            // Check if current user is invited
            const isInvited = invitedPlayers.some((addr) => addr.toLowerCase() === account.toLowerCase())

            // Check if current user already joined
            const alreadyJoined = joinedPlayers.some((addr) => addr.toLowerCase() === account.toLowerCase())

            // Only add games where the current user is invited
            if (isInvited) {
              games.push({
                id: gameId,
                creator: game.creator,
                towerSize: Number(game.blocksTotal),
                charityMode: game.charityMode,
                depositAmount: ethers.formatEther(game.fakeDepositPerPlayer),
                invitedPlayers,
                joinedPlayers,
                maxPlayers: Number(game.maxPlayers),
                isInvited,
                alreadyJoined,
              })
            }
          }
        } catch (error) {
          console.error(`Error loading game ${gameId}:`, error)
        }
      }

      // Sort by game ID (newest first)
      games.sort((a, b) => Number(b.id) - Number(a.id))
      setPendingGames(games)
    } catch (error) {
      console.error("Error loading pending games:", error)
    } finally {
      setLoading(false)
    }
  }

  const joinGame = async (gameId, depositAmount) => {
    try {
      setJoiningGame(gameId)

      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Check balance and mint tokens if needed for charity mode
      if (Number.parseFloat(depositAmount) > 0) {
        const fakeToken = new ethers.Contract(CONTRACT_ADDRESSES.FAKE_TOKEN, FAKE_TOKEN_ABI, signer)

        const requiredAmount = ethers.parseEther(depositAmount)
        const currentBalance = await fakeToken.balanceOf(account)

        console.log("Required deposit:", ethers.formatEther(requiredAmount), "FJT")
        console.log("Current balance:", ethers.formatEther(currentBalance), "FJT")

        // Auto-mint tokens if player doesn't have enough
        if (currentBalance < requiredAmount) {
          console.log("Insufficient balance, minting tokens...")
          const mintAmount = ethers.parseEther("1000") // Mint 1000 FJT
          const mintTx = await fakeToken.mintForTesting(account, mintAmount)
          await mintTx.wait()
          console.log("Minted 1000 FJT tokens")

          // Wait a moment for balance to update
          await new Promise((resolve) => setTimeout(resolve, 2000))
        }

        const depositWei = ethers.parseEther(depositAmount)
        const approveTx = await fakeToken.approve(CONTRACT_ADDRESSES.BLOCK_MINER, depositWei)
        await approveTx.wait()
      }

      // Join the game
      const tx = await blockMiner.joinGame(gameId)
      await tx.wait()

      alert("Successfully joined the game!")
      onJoinGame(gameId)
    } catch (error) {
      console.error("Error joining game:", error)
      alert("Failed to join game: " + error.message)
    } finally {
      setJoiningGame(null)
    }
  }

  const formatAddress = (addr) => `${addr.slice(0, 6)}...${addr.slice(-4)}`

  return (
    <div className="dashboard page-content">
      <div className="dashboard-header">
        <button onClick={onBack} className="back-btn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m15 18-6-6 6-6" />
          </svg>
          Back
        </button>
        <div className="user-info">
          <h2>Game Lobby</h2>
        </div>
        <button onClick={loadPendingGames} className="refresh-btn">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M3 21v-5h5" />
          </svg>
          Refresh
        </button>
      </div>

      <div className="dashboard-cards">
        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3>Available Games</h3>
          {loading ? (
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading pending games...</p>
            </div>
          ) : pendingGames.length === 0 ? (
            <div className="no-games">
              <div className="no-games-icon"></div>
              <h3>No pending games found</h3>
              <p>Create a game or wait for friends to invite you!</p>
            </div>
          ) : (
            <div className="games-grid">
          {pendingGames.map((game) => (
            <div key={game.id} className="lobby-game-card">
              <div className="game-card-header">
                <div className="game-id">Game #{game.id}</div>
                <div className="game-status-badge">
                  {game.joinedPlayers.length}/{game.maxPlayers} Players
                </div>
              </div>

              <div className="game-details">
                <div className="detail-row">
                  <span className="detail-label">Creator</span>
                  <span className="detail-value">{formatAddress(game.creator)}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Tower Size</span>
                  <span className="detail-value">{game.towerSize} blocks</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Charity Mode</span>
                  <span className={`detail-value ${game.charityMode ? "charity-enabled" : "charity-disabled"}`}>
                    {game.charityMode ? "Enabled" : "Disabled"}
                  </span>
                </div>
                {game.charityMode && (
                  <div className="detail-row">
                    <span className="detail-label">Buy-in</span>
                    <span className="detail-value buy-in">{game.depositAmount} JFT</span>
                  </div>
                )}
              </div>

              <div className="players-status">
                <h4>
                  Players ({game.joinedPlayers.length}/{game.maxPlayers})
                </h4>
                <div className="players-list">
                  {game.joinedPlayers.map((player, idx) => (
                    <div
                      key={player}
                      className={`player-item ${player.toLowerCase() === account.toLowerCase() ? "current-user" : ""}`}
                    >
                      <div className="player-avatar"></div>
                      <span className="player-name">
                        {player.toLowerCase() === account.toLowerCase() ? "You" : `Player ${idx + 1}`}
                      </span>
                      <span className="player-address">{formatAddress(player)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="game-actions">
                {!game.isInvited ? (
                  <div className="not-invited">
                    <span>Not invited to this game</span>
                  </div>
                ) : game.alreadyJoined ? (
                  <div className="already-joined">
                    <span>You've joined this game</span>
                  </div>
                ) : (
                  <button
                    onClick={() => joinGame(game.id, game.depositAmount)}
                    disabled={joiningGame === game.id}
                    className="join-btn"
                  >
                    {joiningGame === game.id ? (
                      <>
                        <div className="btn-spinner"></div>
                        Joining...
                      </>
                    ) : (
                      <>Join Game ({game.depositAmount} JFT)</>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default GameLobby
