"use client"

import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useParams } from "react-router-dom"
import { useWeb3 } from "./hooks/useWeb3"
import { usePageTransition } from "./hooks/usePageTransition"
import { useSound } from "./hooks/useSound"
import { SoundProvider } from "./contexts/SoundContext"
import WalletConnection from "./components/WalletConnection"
import GameDashboard from "./components/GameDashboard"
import GameView from "./components/GameView"
import CreateGame from "./components/CreateGame"
import GameLobby from "./components/GameLobby"
import TestRoom from "./components/TestRoom"
import MuteButton from "./components/MuteButton"
import "./App.css"

function App() {
  return (
    <SoundProvider>
      <Router>
        <AppContent />
      </Router>
    </SoundProvider>
  )
}

function AppContent() {
  const { isConnected, account, initializing } = useWeb3()
  const { isTransitioning } = usePageTransition()
  const navigate = useNavigate()
  useSound() // Add sound effects to all buttons

  const AppHeader = () => (
    <header className="app-header">
      <div className="container">
        <div className="header-content">
          <div className="header-left">
            <h1 
              onClick={() => navigate("/")}
              style={{ cursor: "pointer" }}
            >
              On-chain Jenga
            </h1>
            <p>The classic tower game, now on blockchain!</p>
          </div>
          <div className="header-right">
            <MuteButton />
          </div>
        </div>
      </div>
    </header>
  )

  if (initializing) {
    return (
      <div className="App">
        <AppHeader />
        <main className="container">
          <div className="page-content">
            <div className="loading">Initializing...</div>
          </div>
        </main>
      </div>
    )
  }

  if (!isConnected) {
    return (
      <div className="App">
        <AppHeader />
        <main className="container">
          <div className="page-content">
            <WalletConnection />
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="App">
      <AppHeader />
      <main className="container">
        <div className={`page-content ${isTransitioning ? 'page-transition-enter' : 'page-transition-enter-active'}`}>
          <Routes>
            <Route path="/" element={<GameDashboard account={account} />} />
            <Route path="/create" element={<CreateGameRoute />} />
            <Route path="/lobby" element={<GameLobbyRoute />} />
            <Route path="/test" element={<TestRoomRoute />} />
            <Route path="/game/:gameId" element={<GameRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function CreateGameRoute() {
  const navigate = useNavigate()
  return <CreateGame onGameCreated={(id) => navigate(`/game/${id}`)} onBack={() => navigate("/")} />
}

function GameLobbyRoute() {
  const navigate = useNavigate()
  return <GameLobby onJoinGame={(id) => navigate(`/game/${id}`)} onBack={() => navigate("/")} />
}

function TestRoomRoute() {
  const navigate = useNavigate()
  return <TestRoom onBack={() => navigate("/")} />
}

function GameRoute() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  return <GameView gameId={gameId} onBack={() => navigate("/")} />
}

export default App
