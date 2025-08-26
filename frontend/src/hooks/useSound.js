import { useEffect } from 'react'
import { soundManager } from '../utils/sounds'

// Hook to add sound effects to all buttons and interactive elements
export const useSound = () => {
  useEffect(() => {
    // Add sound effects to all buttons
    const addSoundToButtons = () => {
      const buttons = document.querySelectorAll('button:not([data-sound-added])')
      
      buttons.forEach(button => {
        // Mark as processed
        button.setAttribute('data-sound-added', 'true')
        
        // Add hover sound (subtle)
        button.addEventListener('mouseenter', () => {
          if (!button.disabled) {
            soundManager.playHover()
          }
        })
        
        // Add click sound (except for specific buttons that have custom sounds)
        const hasCustomSound = button.classList.contains('commit-btn') || 
                              button.classList.contains('reveal-btn') ||
                              button.classList.contains('start-game-btn') ||
                              button.classList.contains('create-game-btn') ||
                              button.classList.contains('join-btn')
        
        if (!hasCustomSound) {
          button.addEventListener('click', () => {
            if (!button.disabled) {
              soundManager.playClick()
            }
          })
        }
      })
    }
    
    // Add sounds to existing buttons
    addSoundToButtons()
    
    // Observer to add sounds to dynamically created buttons
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          addSoundToButtons()
        }
      })
    })
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    })
    
    return () => {
      observer.disconnect()
    }
  }, [])
  
  return soundManager
}