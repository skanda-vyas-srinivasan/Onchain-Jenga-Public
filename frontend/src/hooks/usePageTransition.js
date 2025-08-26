import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export const usePageTransition = () => {
  const [isTransitioning, setIsTransitioning] = useState(false)
  const location = useLocation()

  useEffect(() => {
    // Start transition
    setIsTransitioning(true)
    
    // End transition after animation completes
    const timer = setTimeout(() => {
      setIsTransitioning(false)
    }, 300) // Match CSS animation duration

    return () => clearTimeout(timer)
  }, [location.pathname])

  return { isTransitioning }
}