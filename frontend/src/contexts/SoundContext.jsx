import { createContext, useContext, useState, useEffect } from 'react'
import { soundManager } from '../utils/sounds'

const SoundContext = createContext()

export const SoundProvider = ({ children }) => {
  const [isMuted, setIsMuted] = useState(() => {
    // Load mute state from localStorage
    return localStorage.getItem('soundMuted') === 'true'
  })

  useEffect(() => {
    // Update sound manager when mute state changes
    soundManager.setEnabled(!isMuted)
    // Save to localStorage
    localStorage.setItem('soundMuted', isMuted.toString())
  }, [isMuted])

  const toggleMute = () => {
    setIsMuted(!isMuted)
  }

  return (
    <SoundContext.Provider value={{ isMuted, toggleMute }}>
      {children}
    </SoundContext.Provider>
  )
}

export const useSoundContext = () => {
  const context = useContext(SoundContext)
  if (!context) {
    throw new Error('useSoundContext must be used within a SoundProvider')
  }
  return context
}