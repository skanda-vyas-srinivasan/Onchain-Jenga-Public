"use client"

import { useState } from "react"
import { ethers } from "ethers"
import { useWeb3 } from "../hooks/useWeb3"
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI, FAKE_TOKEN_ABI } from "../contracts/contracts"

const CreateGame = ({ onGameCreated, onBack }) => {
  const { signer } = useWeb3()
  const [gameSettings, setGameSettings] = useState({
    towerSize: 50,
    players: [""],
    turnWindow: 50, // blocks
    charityMode: true,
    depositAmount: "100",
  })
  const [loading, setLoading] = useState(false)

  const addPlayer = () => {
    setGameSettings((prev) => ({
      ...prev,
      players: [...prev.players, ""],
    }))
  }

  const removePlayer = (index) => {
    setGameSettings((prev) => ({
      ...prev,
      players: prev.players.filter((_, i) => i !== index),
    }))
  }

  const updatePlayer = (index, address) => {
    setGameSettings((prev) => ({
      ...prev,
      players: prev.players.map((player, i) => (i === index ? address : player)),
    }))
  }

  const createGame = async () => {
    try {
      setLoading(true)

      // Validate inputs
      const validPlayers = gameSettings.players.filter((p) => p.trim() !== "")
      if (validPlayers.length < 1) {
        alert("Please add at least one other player")
        return
      }

      // Create contract instances
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      let depositAmountWei = ethers.parseEther("0")

      if (gameSettings.charityMode && gameSettings.depositAmount) {
        depositAmountWei = ethers.parseEther(gameSettings.depositAmount)

        // Creator approves their own deposit first
        const fakeToken = new ethers.Contract(CONTRACT_ADDRESSES.FAKE_TOKEN, FAKE_TOKEN_ABI, signer)

        const approveTx = await fakeToken.approve(CONTRACT_ADDRESSES.BLOCK_MINER, depositAmountWei)
        await approveTx.wait()
      }

      // Create the game with invited players (creator joins automatically)
      const tx = await blockMiner.createGame(
        gameSettings.towerSize,
        validPlayers, // Only invited players, creator joins automatically
        gameSettings.turnWindow,
        gameSettings.charityMode,
        depositAmountWei,
      )

      const receipt = await tx.wait()

      // Parse events using the contract interface
      const parsedLogs = receipt.logs
        .map((log) => {
          try {
            return blockMiner.interface.parseLog(log)
          } catch {
            return null
          }
        })
        .filter((log) => log !== null)

      const gameCreatedEvent = parsedLogs.find((log) => log.name === "GameCreated")

      if (gameCreatedEvent) {
        const gameId = gameCreatedEvent.args[0].toString()
        alert("Game created successfully! Game ID: " + gameId)
        onGameCreated(gameId)
      } else {
        alert("Game created but could not extract ID. Check the lobby!")
      }
    } catch (error) {
      console.error("Error creating game:", error)
      alert("Failed to create game: " + error.message)
    } finally {
      setLoading(false)
    }
  }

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
          <h2>Create New Game</h2>
        </div>
      </div>

      <div className="dashboard-cards">
        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3>Game Configuration</h3>

          <div className="settings-grid">
            <div className="setting-group">
              <label className="setting-label">Tower Size</label>
              <div className="input-wrapper">
                <input
                  type="number"
                  min="5"
                  max="50"
                  value={gameSettings.towerSize}
                  onChange={(e) =>
                    setGameSettings((prev) => ({
                      ...prev,
                      towerSize: Number.parseInt(e.target.value),
                    }))
                  }
                  className="number-input"
                />
                <span className="input-suffix">blocks</span>
              </div>
            </div>

            <div className="setting-group">
              <label className="setting-label">Turn Window</label>
              <div className="input-wrapper">
                <input
                  type="number"
                  min="10"
                  max="200"
                  value={gameSettings.turnWindow}
                  onChange={(e) =>
                    setGameSettings((prev) => ({
                      ...prev,
                      turnWindow: Number.parseInt(e.target.value),
                    }))
                  }
                  className="number-input"
                />
                <span className="input-suffix">blocks</span>
              </div>
              <small className="setting-help">Players have this many blocks to make their move</small>
            </div>
          </div>

          <div className="charity-section">
            <div className="charity-toggle">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={gameSettings.charityMode}
                  onChange={(e) =>
                    setGameSettings((prev) => ({
                      ...prev,
                      charityMode: e.target.checked,
                    }))
                  }
                  className="toggle-input"
                />
                <span className="toggle-slider"></span>
                <span className="toggle-text">Enable Charity Mode</span>
              </label>
            </div>

            {gameSettings.charityMode && (
              <div className="charity-settings">
                <div className="setting-group">
                  <label className="setting-label">Deposit per player</label>
                  <div className="input-wrapper">
                    <input
                      type="number"
                      min="0"
                      value={gameSettings.depositAmount}
                      onChange={(e) =>
                        setGameSettings((prev) => ({
                          ...prev,
                          depositAmount: e.target.value,
                        }))
                      }
                      className="number-input"
                    />
                    <span className="input-suffix">JFT</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3>Player Invitations</h3>
          <div className="players-section">
            {gameSettings.players.map((player, index) => (
              <div key={index} className="player-input-row">
                <div className="player-input-wrapper">
                  <input
                    type="text"
                    placeholder="0x... (Ethereum address)"
                    value={player}
                    onChange={(e) => updatePlayer(index, e.target.value)}
                    className="address-input"
                  />
                </div>
                {gameSettings.players.length > 1 && (
                  <button onClick={() => removePlayer(index)} className="remove-player-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 6L6 18" />
                      <path d="M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}

            <button onClick={addPlayer} className="add-player-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              Add Player
            </button>
          </div>
        </div>

        <div className="card" style={{ gridColumn: "span 2", textAlign: "center" }}>
          <button onClick={createGame} disabled={loading} className="create-game-btn">
          {loading ? (
            <>
              <div className="btn-spinner"></div>
              Creating Game...
            </>
          ) : (
            <>Create Game</>
          )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CreateGame
