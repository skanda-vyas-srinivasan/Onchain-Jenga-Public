"use client"

import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { ethers } from "ethers"
import { useWeb3 } from "../hooks/useWeb3"
import { CONTRACT_ADDRESSES, FAKE_TOKEN_ABI, BLOCK_MINER_ABI } from "../contracts/contracts"

// Game Card Component
const GameCard = ({ game, navigate }) => (
  <div key={game.id} className="game-card" onClick={() => navigate(`/game/${game.id}`)}>
    <div className="game-card-header">
      <h4>Game #{game.id}</h4>
      <span
        className={`status-badge ${
          game.inProgress ? "in-progress" : game.isWaitingForPlayers ? "waiting" : "ready"
        }`}
      >
        {game.inProgress ? "Playing" : game.isWaitingForPlayers ? "Waiting" : "Ready"}
      </span>
    </div>
    <div className="game-card-details">
      <p>{game.blocksTotal} blocks tower</p>
      <p>
        {game.joinedPlayers.length}/{game.maxPlayers} players joined
      </p>
      {game.charityMode && <p>Charity Mode Active</p>}
    </div>
    <div className="game-card-footer">
      <span className="play-button">Enter Game</span>
    </div>
  </div>
)

const GameDashboard = ({ account }) => {
  const { disconnectWallet, signer } = useWeb3()
  const navigate = useNavigate()
  const [tokenBalance, setTokenBalance] = useState("0")
  const [mintingTokens, setMintingTokens] = useState(false)
  const [myGames, setMyGames] = useState([])
  const [loadingGames, setLoadingGames] = useState(false)
  const [showTestRoom, setShowTestRoom] = useState(false) // Cheat mode toggle
  const [showUpdateLog, setShowUpdateLog] = useState(false) // Update log toggle
  const keySequenceRef = useRef('') // Track key sequence with ref

  const shortAddress = account ? `${account.slice(0, 6)}...${account.slice(-4)}` : ""

  const loadTokenBalance = async () => {
    if (!signer || !account) return

    try {
      const fakeToken = new ethers.Contract(CONTRACT_ADDRESSES.FAKE_TOKEN, FAKE_TOKEN_ABI, signer)

      const balance = await fakeToken.balanceOf(account)
      setTokenBalance(ethers.formatEther(balance))
    } catch (error) {
      console.error("Failed to load token balance:", error)
    }
  }

  const mintTestTokens = async () => {
    if (!signer || !account) return

    try {
      setMintingTokens(true)

      const fakeToken = new ethers.Contract(CONTRACT_ADDRESSES.FAKE_TOKEN, FAKE_TOKEN_ABI, signer)

      const tx = await fakeToken.mintForTesting(account, ethers.parseEther("1000"))
      await tx.wait()

      await loadTokenBalance()
      alert("Successfully minted 1,000 FJT tokens!")
    } catch (error) {
      console.error("Failed to mint tokens:", error)
      alert("Failed to mint tokens: " + error.message)
    } finally {
      setMintingTokens(false)
    }
  }

  const loadMyGames = async () => {
    // Active games temporarily disabled - work in progress
    setMyGames([])
    setLoadingGames(false)
  }

  const killAllMyGames = async () => {
    if (!signer) return

    const confirmKill = window.confirm(`⚠️ This will try to expire ALL ${myGames.length} games on your dashboard. Are you sure?`)
    if (!confirmKill) return

    try {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)
      let killedCount = 0
      let failedCount = 0

      console.log(`🗑️ Attempting to kill ${myGames.length} games...`)

      // Try to expire all games in the current dashboard list
      for (const game of myGames) {
        try {
          console.log(`Trying to expire game ${game.id} - Status: inProgress=${game.inProgress}, isWaitingForPlayers=${game.isWaitingForPlayers}`)
          
          // Try different approaches based on game state
          if (game.isWaitingForPlayers) {
            // For waiting games, try the expire function
            const tx = await blockMiner.expireInactiveGame(game.id)
            await tx.wait()
            killedCount++
            console.log(`✅ Expired waiting game ${game.id}`)
          } else if (game.inProgress) {
            // For in-progress games, we might need a different approach
            // Try to expire as inactive (might fail if not actually inactive)
            const tx = await blockMiner.expireInactiveGame(game.id)
            await tx.wait()
            killedCount++
            console.log(`✅ Expired in-progress game ${game.id}`)
          } else {
            console.log(`⚠️ Game ${game.id} in unknown state, trying expire anyway...`)
            const tx = await blockMiner.expireInactiveGame(game.id)
            await tx.wait()
            killedCount++
            console.log(`✅ Expired game ${game.id}`)
          }
        } catch (error) {
          failedCount++
          console.log(`❌ Could not expire game ${game.id}:`, error.message)
        }
      }

      alert(`🗑️ Results: ${killedCount} games killed, ${failedCount} failed to kill`)
      await loadMyGames() // Refresh the list
    } catch (error) {
      console.error("Error killing games:", error)
      alert("Failed to kill games: " + error.message)
    }
  }

  const expireOldGames = async () => {
    if (!signer) return

    try {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      const nextGameId = Number(await blockMiner.nextGameId())
      let expiredCount = 0

      for (let i = 1; i < nextGameId - 3; i++) {
        try {
          const game = await blockMiner.getGame(i)
          const isWaiting = Boolean(game[14])
          const hasWinner = game[16] !== "0x0000000000000000000000000000000000000000"

          if (isWaiting && !hasWinner) {
            const tx = await blockMiner.expireInactiveGame(i)
            await tx.wait()
            expiredCount++
          }
        } catch (error) {
          // Skip games that can't be expired or don't exist
        }
      }

      if (expiredCount > 0) {
        alert(`Cleaned up ${expiredCount} old games!`)
        await loadMyGames()
      } else {
        alert("No old games to clean up!")
      }
    } catch (error) {
      alert("Failed to clean up games: " + error.message)
    }
  }

  useEffect(() => {
    if (signer && account) {
      loadTokenBalance()
      loadMyGames()
    }
  }, [signer, account])

  // Cheat code listener for "iloveskanda" to show test room
  useEffect(() => {
    const handleKeyPress = (event) => {
      keySequenceRef.current = (keySequenceRef.current + event.key.toLowerCase()).slice(-11) // Keep last 11 chars
      console.log('Key pressed:', event.key, 'Current sequence:', keySequenceRef.current) // Debug log
      
      if (keySequenceRef.current === 'iloveskanda') {
        setShowTestRoom(prev => {
          console.log('CHEAT ACTIVATED:', !prev, 'from GameDashboard component')
          return !prev
        })
        keySequenceRef.current = '' // Reset sequence
      }
    }

    console.log('Adding keydown listener for test room cheat') // Debug log
    window.addEventListener('keydown', handleKeyPress)
    return () => {
      console.log('Removing keydown listener for test room cheat') // Debug log  
      window.removeEventListener('keydown', handleKeyPress)
    }
  }, [])

  return (
    <div className="dashboard page-content">
      <div className="dashboard-header">
        <div className="user-info">
          <h2>Welcome, {shortAddress}</h2>
        </div>
        <button
          onClick={() => {
            console.log("Disconnect button clicked")
            disconnectWallet()
          }}
          className="disconnect-btn"
        >
          Disconnect Wallet
        </button>
      </div>

      <div className="dashboard-content">
        <div className="dashboard-main">
          <div className="dashboard-cards">
            <div className="card">
              <h3>Quick Play</h3>
              <p>Start or join games with friends around the world</p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <button
                  onClick={() => navigate("/create")}
                  className="primary-btn"
                  style={{ flex: 1, minWidth: "120px" }}
                >
                  Create Game
                </button>
                <button
                  onClick={() => navigate("/lobby")}
                  className="primary-btn"
                  style={{
                    flex: 1,
                    minWidth: "120px",
                    background: "linear-gradient(135deg, #8b5cf6 0%, #a855f7 100%)",
                  }}
                >
                  Join Game
                </button>
              </div>
            </div>

            <div className="card">
              <h3>Your Balance</h3>
              <p style={{ fontSize: "1.5rem", fontWeight: "700", color: "var(--foreground)", margin: "1rem 0" }}>
                {tokenBalance} FJT
              </p>
              <button
                onClick={mintTestTokens}
                disabled={mintingTokens}
                className="primary-btn"
                style={{ width: "100%" }}
              >
                {mintingTokens ? "Minting..." : "Mint 1,000 Test Tokens"}
              </button>
              <small
                style={{ display: "block", marginTop: "0.75rem", color: "var(--muted-foreground)", fontWeight: "500" }}
              >
                Get free FJT tokens for testing and charity gameplay
              </small>
            </div>

            {showTestRoom && (
              <div className="card">
                <h3>Test Room 🔧</h3>
                <p style={{ fontSize: "0.9rem", color: "var(--muted-foreground)", margin: "1rem 0" }}>
                  Practice removing blocks and test probability calculations without blockchain transactions
                </p>
                <button
                  onClick={() => navigate("/test")}
                  className="primary-btn"
                  style={{
                    width: "100%",
                    background: "linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%)",
                  }}
                >
                  Enter Test Room
                </button>
                <small style={{ 
                  display: "block", 
                  marginTop: "0.75rem", 
                  color: "var(--muted-foreground)", 
                  fontStyle: "italic" 
                }}>
                  Developer/Testing Mode Activated
                </small>
              </div>
            )}

            <div className="card" style={{ gridColumn: "span 2" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "1.5rem",
                }}
              >
                <h3>My Active Games</h3>
              </div>

              <div className="work-in-progress" style={{
                textAlign: "center",
                padding: "3rem 1rem",
                color: "#7f8c8d",
                backgroundColor: "#f8f9fa",
                borderRadius: "8px",
                border: "2px dashed #bdc3c7"
              }}>
                <div style={{ fontSize: "2rem", marginBottom: "1rem" }}>🚧</div>
                <h4 style={{ margin: "0 0 0.5rem 0", color: "#34495e" }}>Work in Progress</h4>
                <p style={{ margin: "0", fontSize: "0.9rem" }}>
                  Active games display is being improved.<br/>
                  Use "Create Game" or "Join Games" to play!
                </p>
              </div>
            </div>

            <div className="card">
              <h3>Achievements</h3>
              <p>Your gaming badges and milestones</p>
              <div className="badges">
                <span className="badge">First Game</span>
                <span className="badge disabled">Champion</span>
                <span className="badge disabled">Charitable</span>
                <span className="badge disabled">Precision Player</span>
              </div>
            </div>
          </div>

          <div className="game-rules">
            <h3>How to Play On-chain Jenga</h3>
            <ol>
              <li>
                <strong>Create a Game:</strong> Set up a new game and invite friends by sharing their wallet addresses
              </li>
              <li>
                <strong>Join & Start:</strong> Players join the game and the creator sets the random seed to determine
                collapse
              </li>
              <li>
                <strong>Take Turns:</strong> Each player commits and reveals their block choice using our secure
                commit-reveal system
              </li>
              <li>
                <strong>Win & Give:</strong> The last safe player wins and chooses a charity to receive the pooled
                tokens <em>(WIP)</em>
              </li>
              <li>
                <strong>Earn Rewards:</strong> All players except the one who caused collapse earn points and
                achievement badges <em>(WIP)</em>
              </li>
            </ol>
          </div>

          <div className="update-log">
            <div 
              className="update-log-header"
              onClick={() => setShowUpdateLog(!showUpdateLog)}
              style={{
                cursor: "pointer",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "1rem 0",
                borderBottom: "1px solid var(--border)",
                marginBottom: showUpdateLog ? "1rem" : "0"
              }}
            >
              <h3 style={{ margin: 0 }}>Update Log</h3>
              <span style={{ 
                fontSize: "1.2rem", 
                transform: showUpdateLog ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s ease"
              }}>
                ▼
              </span>
            </div>
            
            {showUpdateLog && (
              <div className="update-log-content" style={{
                backgroundColor: "var(--card-background)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                padding: "1.5rem",
                marginBottom: "1rem",
                color: "var(--foreground)"
              }}>
                <div className="update-item" style={{ marginBottom: "1.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <strong style={{ color: "var(--foreground)" }}>v1.2.0 - Game Flow Improvements</strong>
                    <span style={{ color: "var(--muted-foreground)", fontSize: "0.9rem" }}>Aug 26, 2024</span>
                  </div>
                  <ul style={{ margin: "0.5rem 0", paddingLeft: "1.5rem", color: "var(--foreground)" }}>
                    <li style={{ marginBottom: "0.25rem" }}>Fixed tower collapse animation timing - now plays before win/lose messages</li>
                    <li style={{ marginBottom: "0.25rem" }}>Added better game over messages based on collapse vs timeout</li>
                    <li style={{ marginBottom: "0.25rem" }}>Improved Vercel deployment routing for page refreshes</li>
                  </ul>
                </div>
                
                <div className="update-item" style={{ marginBottom: "1.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <strong style={{ color: "var(--foreground)" }}>v1.1.0 - UI Polish & Stability</strong>
                    <span style={{ color: "var(--muted-foreground)", fontSize: "0.9rem" }}>Aug 25, 2024</span>
                  </div>
                  <ul style={{ margin: "0.5rem 0", paddingLeft: "1.5rem", color: "var(--foreground)" }}>
                    <li style={{ marginBottom: "0.25rem" }}>Simplified active games filtering logic</li>
                    <li style={{ marginBottom: "0.25rem" }}>Hidden buggy features with "Work in Progress" labels</li>
                    <li style={{ marginBottom: "0.25rem" }}>Added smart commit cooldown based on blockchain state</li>
                    <li style={{ marginBottom: "0.25rem" }}>Improved error handling and user feedback</li>
                  </ul>
                </div>
                
                <div className="update-item">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <strong style={{ color: "var(--foreground)" }}>v1.0.0 - Initial Launch</strong>
                    <span style={{ color: "var(--muted-foreground)", fontSize: "0.9rem" }}>Aug 20, 2024</span>
                  </div>
                  <ul style={{ margin: "0.5rem 0", paddingLeft: "1.5rem", color: "var(--foreground)" }}>
                    <li style={{ marginBottom: "0.25rem" }}>Fully on-chain Jenga game with commit-reveal moves</li>
                    <li style={{ marginBottom: "0.25rem" }}>3D tower visualization with Three.js</li>
                    <li style={{ marginBottom: "0.25rem" }}>Probability-based physics simulation in Solidity</li>
                    <li style={{ marginBottom: "0.25rem" }}>Real-time multiplayer with blockchain events</li>
                    <li style={{ marginBottom: "0.25rem" }}>Test token system for entry fees and rewards</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default GameDashboard
