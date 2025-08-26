"use client"

import { useState } from "react"
import { useWeb3 } from "../hooks/useWeb3"

const WalletConnection = () => {
  const { connectWallet, loading } = useWeb3()
  const [showSetupGuide, setShowSetupGuide] = useState(false)

  return (
    <div className="wallet-connection">
      <div className="wallet-card">
        <h2>Connect Your Wallet</h2>
        <p>
          Connect your MetaMask wallet to start playing On-chain Jenga and join the decentralized gaming revolution!
        </p>

        <button onClick={connectWallet} disabled={loading} className="connect-button">
          {loading ? "Connecting..." : "Connect MetaMask"}
        </button>

        <div className="setup-guide">
          <div 
            className="setup-guide-header"
            onClick={() => setShowSetupGuide(!showSetupGuide)}
            style={{
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "1rem 0",
              borderBottom: "1px solid var(--border)",
              marginBottom: showSetupGuide ? "1rem" : "0"
            }}
          >
            <h3 style={{ margin: 0 }}>First time? Setup Guide</h3>
            <span style={{ 
              fontSize: "1.2rem", 
              transform: showSetupGuide ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.2s ease"
            }}>
              ▼
            </span>
          </div>
          
          {showSetupGuide && (
            <div className="setup-guide-content" style={{
              backgroundColor: "var(--muted)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              padding: "2rem",
              marginBottom: "1rem",
              color: "var(--foreground)"
            }}>
              <div className="setup-step" style={{ 
                backgroundColor: "var(--card-background)",
                padding: "1.5rem",
                borderRadius: "8px",
                marginBottom: "1.5rem"
              }}>
                <h4 style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  Step 1: Install MetaMask
                </h4>
                <p style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  Visit <strong>metamask.io</strong> and install the browser extension or mobile app.
                </p>
                <div style={{ color: "var(--foreground)", lineHeight: "1.6" }}>
                  • Create a new wallet or import existing one<br/>
                  • Save your seed phrase securely (never share it!)<br/>
                  • Set a strong password
                </div>
              </div>

              <div className="setup-step" style={{ 
                backgroundColor: "var(--card-background)",
                padding: "1.5rem",
                borderRadius: "8px",
                marginBottom: "1.5rem"
              }}>
                <h4 style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  Step 2: Connect to Sepolia Testnet
                </h4>
                <p style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  This game runs on Sepolia testnet (free to play):
                </p>
                <div style={{ color: "var(--foreground)", marginBottom: "1rem", lineHeight: "1.6" }}>
                  1. Open MetaMask and click the network dropdown (top center)<br/>
                  2. Click "Add network" or "Add a network manually"<br/>
                  3. Select "Sepolia test network" from the list (click edit and save)
                </div>
              </div>

              <div className="setup-step" style={{ 
                backgroundColor: "var(--card-background)",
                padding: "1.5rem",
                borderRadius: "8px",
                marginBottom: "1.5rem"
              }}>
                <h4 style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  Step 3: Get Test ETH
                </h4>
                <p style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  You need a tiny amount of Sepolia ETH for gas fees:
                </p>
                <div style={{ color: "var(--foreground)", lineHeight: "1.6" }}>
                  • Visit a Sepolia faucet like <strong>Google Web3 faucet</strong> or <strong>Sepolia PoW faucet</strong><br/>
                  • Paste your wallet address and request test ETH<br/>
                  • Wait a few minutes for the transaction to complete<br/>
                  • Get at least 0.05 ETH so you can play a good amount of games
                </div>
              </div>

              <div className="setup-step" style={{ 
                backgroundColor: "var(--card-background)",
                padding: "1.5rem",
                borderRadius: "8px"
              }}>
                <h4 style={{ color: "var(--foreground)", marginBottom: "1rem" }}>
                  Step 4: Ready to Play!
                </h4>
                <p style={{ color: "var(--foreground)" }}>
                  Click "Connect MetaMask" above and you're all set! The game provides free test tokens for playing.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="features">
          <h3>What you can do:</h3>
          <ul>
            <li>Play multiplayer Jenga with friends worldwide</li>
            <li>Use testnet tokens (completely free to play)</li>
            <li>Winners choose charities to receive donations</li>
            <li>Earn achievements and build your gaming reputation</li>
            <li>Enjoy provably fair gameplay with blockchain security</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default WalletConnection
