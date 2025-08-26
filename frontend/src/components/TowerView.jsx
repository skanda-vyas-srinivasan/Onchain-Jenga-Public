import { useState, useEffect, useRef, Suspense, memo, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { OrbitControls, Text, Box } from "@react-three/drei"
import { useWeb3 } from "../hooks/useWeb3"
import { ethers } from "ethers"
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI } from "../contracts/contracts"
import { soundManager } from "../utils/sounds"

const JengaBlock = memo(({ position, worldPosition, isRemoved, isSelected, isClickable, onClick, blockIndex, isFalling, fallDelay, blockDirection, isRisky = false, collapseProbability }) => {
  const meshRef = useRef()
  const [hovered, setHovered] = useState(false)
  const [fallPosition, setFallPosition] = useState([...position])
  const [fallRotation, setFallRotation] = useState([0, 0, 0])
  const [fallVelocity, setFallVelocity] = useState([0, 0, 0])
  const [isAnimatingFall, setIsAnimatingFall] = useState(false)
  const [isBeingRemoved, setIsBeingRemoved] = useState(false)
  const [removalProgress, setRemovalProgress] = useState(0)
  const [wasRemoved, setWasRemoved] = useState(false)

  // Trigger removal animation when block becomes removed
  useEffect(() => {
    if (isRemoved && !wasRemoved && !isBeingRemoved) {
      setIsBeingRemoved(true)
      setWasRemoved(true)
    }
  }, [isRemoved, wasRemoved, isBeingRemoved])

  useFrame((state, delta) => {
    if (meshRef.current) {
      // Handle removal animation - MUCH FASTER
      if (isBeingRemoved && removalProgress < 1) {
        const newProgress = Math.min(removalProgress + delta * 8, 1) // 8x faster removal
        setRemovalProgress(newProgress)
        
        // Calculate pull-out direction based on block orientation
        const pullDirection = blockDirection === 'horizontal' ? [1, 0, 0] : [0, 0, 1]
        const pullDistance = 2 * newProgress // Shorter pull for snappier feel
        
        // Apply pull-out position
        meshRef.current.position.set(
          pullDirection[0] * pullDistance,
          pullDirection[1] * pullDistance,
          pullDirection[2] * pullDistance
        )
        
        // Quick fade out
        if (meshRef.current.material) {
          meshRef.current.material.transparent = true
          meshRef.current.material.opacity = Math.max(0, 1 - newProgress * 2) // Fade 2x faster
        }
        
        return // Skip other animations during removal
      }
      
      // Normal block animations (not being removed)
      if (!isRemoved) {
        // Start falling animation after delay
        if (isFalling && !isAnimatingFall && state.clock.elapsedTime > fallDelay) {
          setIsAnimatingFall(true)
          // Set initial position to actual world position
          setFallPosition([...worldPosition])
          
          // Add dramatic scatter velocity - blocks spread everywhere!
          const scatterIntensity = 4.0 + Math.random() * 3.0 // Higher intensity (4-7) for wider spread
          const randomAngle = Math.random() * Math.PI * 2 // Random direction
          
          setFallVelocity([
            Math.cos(randomAngle) * scatterIntensity + (Math.random() - 0.5) * 3, // Even stronger X velocity
            Math.random() * 1.0 + 0.2, // Less upward velocity, more outward
            Math.sin(randomAngle) * scatterIntensity + (Math.random() - 0.5) * 3  // Even stronger Z velocity
          ])
        }

        // Animate falling
        if (isAnimatingFall) {
          const gravity = -8.0 // Stronger gravity for dramatic fall
          const groundLevel = -0.7 // Ground collision level
          
          const newVelocity = [
            fallVelocity[0] * 0.95, // Air resistance slows horizontal movement
            fallVelocity[1] + gravity * delta,
            fallVelocity[2] * 0.95
          ]

          const newPosition = [
            fallPosition[0] + newVelocity[0] * delta,
            fallPosition[1] + newVelocity[1] * delta,
            fallPosition[2] + newVelocity[2] * delta
          ]

          // Ground collision - settle naturally with slight height variation
          if (newPosition[1] <= groundLevel) {
            // Add tiny random height variation so blocks don't occupy exact same Y position
            const heightVariation = (blockIndex * 0.02) + (Math.random() * 0.05) // Very small variation (0.02-0.07)
            newPosition[1] = groundLevel + heightVariation
            newVelocity[1] = 0 // Stop vertical movement
            
            // Apply strong friction when on ground - blocks should stop sliding quickly
            const horizontalSpeed = Math.sqrt(newVelocity[0] * newVelocity[0] + newVelocity[2] * newVelocity[2])
            
            if (horizontalSpeed > 0.2) {
              // Strong friction to stop sliding
              newVelocity[0] *= 0.7
              newVelocity[2] *= 0.7
            } else {
              // Stop completely when moving slowly
              newVelocity[0] = 0
              newVelocity[2] = 0
              
              // Set final random rotation and stop rotating
              setFallRotation([
                (Math.random() - 0.5) * 0.4,
                (Math.random() - 0.5) * 0.4,
                (Math.random() - 0.5) * 0.4
              ])
            }
          } else {
            // Add tumbling rotation while falling
            const newRotation = [
              fallRotation[0] + newVelocity[1] * delta * 2,
              fallRotation[1] + newVelocity[0] * delta * 2,
              fallRotation[2] + newVelocity[2] * delta * 2
            ]
            setFallRotation(newRotation)
          }

          setFallVelocity(newVelocity)
          setFallPosition(newPosition)

          // Apply position and rotation
          meshRef.current.position.set(...newPosition)
          meshRef.current.rotation.set(...fallRotation)
        } else {
          // Normal animations when not falling
          meshRef.current.scale.setScalar(hovered && isClickable ? 1.05 : 1)

          // Gentle rotation for selected blocks
          if (isSelected) {
            meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.1
          }
        }
      }
    }
  })

  if (isRemoved && removalProgress >= 1) {
    return null // Don't render fully removed blocks
  }

  return (
    <group position={position}>
      <Box
        ref={meshRef}
        args={[3.0, 0.6, 1.0]} // Proper Jenga block proportions (length, height, width)
        onClick={isClickable ? (e) => {
          e.stopPropagation()
          onClick()
        } : undefined}
        onPointerOver={(e) => {
          if (isClickable) {
            e.stopPropagation()
            setHovered(true)
            soundManager.playHover()
          }
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          setHovered(false)
        }}
      >
        <meshStandardMaterial
          color={
            isSelected ? "#3498db" : 
            isRisky ? "#c9965f" : // Slightly darker wood for risky blocks (like no-nft version)
            hovered && isClickable ? "#f39c12" : "#d4a574"
          }
          roughness={0.8}
          metalness={0.1}
        />
      </Box>

      {/* Block number text */}
      <Text position={[0, 0, 0.6]} fontSize={0.25} color="#8b4513" anchorX="center" anchorY="middle">
        {blockIndex + 1}
      </Text>
      
    </group>
  )
})

const Tower3D = ({ towerState, selectedBlock, onBlockClick, isYourTurn, commitPhase, isCollapsed, riskyBlocks, blockProbabilities }) => {
  const { camera } = useThree()
  const controlsRef = useRef()
  const [orbitTargetY, setOrbitTargetY] = useState(0) // Y position of orbit target
  
  // Calculate tower dimensions for dynamic camera positioning
  const towerHeight = towerState.length > 0 ? (Math.floor((towerState.length - 1) / 3) + 1) * 0.65 : 1
  const cameraDistance = Math.max(8, towerHeight * 0.8) // Scale camera distance with tower height
  const maxZoomDistance = Math.max(50, towerHeight * 2.5) // Much more generous zoom out limit
  
  // Debug logging

  useEffect(() => {
    // Position camera for good tower view, scaled based on tower size
    camera.position.set(cameraDistance, Math.max(6, towerHeight * 0.6), cameraDistance)
    camera.lookAt(0, orbitTargetY, 0) // Look at current orbit target height
  }, [camera, cameraDistance, towerHeight, orbitTargetY])

  // Update orbit controls when zoom distance changes
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.maxDistance = maxZoomDistance
      controlsRef.current.target.set(0, orbitTargetY, 0) // Set orbit target
      controlsRef.current.update()
    }
  }, [maxZoomDistance, orbitTargetY])

  // Keyboard and mouse controls for changing orbit target
  useEffect(() => {
    const handleKeyPress = (event) => {
      const stepSize = Math.max(1, towerHeight * 0.1) // Step size scales with tower height
      
      switch(event.key.toLowerCase()) {
        case 'q': // Q = move focus up
          setOrbitTargetY(prev => Math.min(prev + stepSize, towerHeight))
          break
        case 'e': // E = move focus down  
          setOrbitTargetY(prev => Math.max(prev - stepSize, 0))
          break
        case 'r': // R = reset to base
          setOrbitTargetY(0)
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [towerHeight])


  const towerBlocks = useMemo(() => {
    const blocks = []
    const blocksPerRow = 3
    const rowHeight = 0.65
    const blockWidth = 1.05
    
    towerState.forEach((block, index) => {
      const row = Math.floor(index / blocksPerRow)
      const posInRow = index % blocksPerRow
      const isEvenRow = row % 2 === 0

      let x, z, rotation, blockDirection
      
      if (isEvenRow) {
        x = 0
        z = (posInRow - 1) * blockWidth
        rotation = [0, 0, 0]
        blockDirection = 'horizontal'
      } else {
        x = (posInRow - 1) * blockWidth
        z = 0
        rotation = [0, Math.PI / 2, 0]
        blockDirection = 'vertical'
      }

      const y = row * rowHeight

      blocks.push(
        <group key={index} position={[x, y, z]} rotation={rotation}>
          <JengaBlock
            position={[0, 0, 0]}
            worldPosition={[x, y, z]}
            isRemoved={block.removed}
            isSelected={selectedBlock === index}
            isClickable={isYourTurn && !commitPhase && !block.removed && !isCollapsed}
            onClick={() => onBlockClick(index)}
            blockIndex={index}
            isFalling={isCollapsed && !block.removed}
            fallDelay={index * 0.1}
            blockDirection={blockDirection}
            isRisky={riskyBlocks && riskyBlocks.includes(index)}
            collapseProbability={blockProbabilities && blockProbabilities[index]}
          />
        </group>,
      )
    })

    return blocks
  }, [towerState, selectedBlock, isYourTurn, commitPhase, isCollapsed, riskyBlocks, blockProbabilities, onBlockClick])

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 10, 5]} intensity={0.8} castShadow />
      <pointLight position={[-10, 10, -10]} intensity={0.3} />

      {/* Ground plane */}
      <mesh position={[0, -1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#2c3e50" opacity={0.1} transparent />
      </mesh>

      {/* Tower blocks */}
      {towerBlocks}

      {/* Focus level indicator */}
      <mesh position={[0, orbitTargetY, 0]}>
        <sphereGeometry args={[0.1]} />
        <meshBasicMaterial color="#00ff00" opacity={0.6} transparent />
      </mesh>

      {/* Camera controls with dynamic zoom limits */}
      <OrbitControls
        ref={controlsRef}
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={1}
        maxDistance={maxZoomDistance}
        maxPolarAngle={Math.PI / 2}
        enableDamping={true}
        dampingFactor={0.05}
        rotateSpeed={0.5}
        zoomSpeed={1.2}
        panSpeed={0.8}
      />
    </>
  )
}

const TowerView = ({ gameId, game, isYourTurn, onMoveComplete, currentUser }) => {
  const { signer } = useWeb3()
  const [towerState, setTowerState] = useState([])
  const [selectedBlock, setSelectedBlock] = useState(null)
  const [commitPhase, setCommitPhase] = useState(false)
  const [loading, setLoading] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [showGameOverOverlay, setShowGameOverOverlay] = useState(false)
  const [gameOverDelayComplete, setGameOverDelayComplete] = useState(false)
  const [riskyBlocks, setRiskyBlocks] = useState([])
  const [blockProbabilities, setBlockProbabilities] = useState({})
  const [showProbabilities, setShowProbabilities] = useState(() => {
    return localStorage.getItem('cheat_probabilities') === 'true'
  }) // Cheat mode toggle
  const [keySequence, setKeySequence] = useState('') // Track key sequence
  const [commitCooldown, setCommitCooldown] = useState(false) // Prevent commits during tower updates
  const [pendingRemovedBlock, setPendingRemovedBlock] = useState(null) // Track which block should be removed

  useEffect(() => {
    if (signer && game && game.blocksTotal) {
      loadTowerState()

      // Real-time event listener for tower updates
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      const handleMoveRevealed = async (eventGameId, player, blockIndex, collapsed) => {
        if (Number(eventGameId) === Number(gameId)) {
          
          // Start commit cooldown and track which block should be removed
          setCommitCooldown(true)
          setPendingRemovedBlock(Number(blockIndex))
          
          // Trigger falling animation if tower collapsed
          if (collapsed) {
            soundManager.playCollapse()
            setIsCollapsed(true)
            
            // Show game over overlay after blocks settle (1 second - faster)
            setTimeout(() => {
              setShowGameOverOverlay(true)
            }, 1000)
            
            // Complete the transition after another 500ms
            setTimeout(() => {
              setGameOverDelayComplete(true)
            }, 1500)
            
            // Clear cooldown immediately for game over
            setCommitCooldown(false)
            setPendingRemovedBlock(null)
          } else {
            // Only reload tower state if not collapsed (optimization)
            await loadTowerState()
          }
        }
      }

      blockMiner.on("MoveRevealed", handleMoveRevealed)

      return () => {
        blockMiner.off("MoveRevealed", handleMoveRevealed)
      }
    }
  }, [game, signer, gameId])

  // Play win sound when player wins
  useEffect(() => {
    if (game && game.winner && game.winner === currentUser && showGameOverOverlay) {
      soundManager.playWin()
    }
  }, [game?.winner, currentUser, showGameOverOverlay])

  // Cheat code listener for "iloveskanda"
  useEffect(() => {
    const handleKeyPress = (event) => {
      setKeySequence(prev => {
        const newSequence = (prev + event.key.toLowerCase()).slice(-9) // Keep last 9 chars for "showprobs"
        console.log('Key pressed:', event.key, 'Sequence:', newSequence) // Debug log
        if (newSequence === 'showprobs') {
          // Prevent double execution from multiple instances
          if (window.cheatCooldown) return ''
          window.cheatCooldown = true
          setTimeout(() => { window.cheatCooldown = false }, 100)
          
          console.log('SHOWPROBS CHEAT DETECTED!')
          setShowProbabilities(prev => {
            const newState = !prev
            localStorage.setItem('cheat_probabilities', newState.toString())
            console.log('CHEAT ACTIVATED - Setting to:', newState)
            return newState
          })
          return ''
        }
        return newSequence
      })
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => {
      window.removeEventListener('keydown', handleKeyPress)
    }
  }, [])

  // Check if pending block is now removed and clear cooldown
  useEffect(() => {
    if (pendingRemovedBlock !== null && towerState.length > 0) {
      const blockState = towerState[pendingRemovedBlock]
      if (blockState && blockState.removed) {
        // Block is now removed in our state, clear cooldown
        setCommitCooldown(false)
        setPendingRemovedBlock(null)
      }
    }
  }, [towerState, pendingRemovedBlock])

  const loadTowerState = async () => {
    if (!signer) {
      console.log("No signer available for tower state")
      return
    }

    try {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)
      const towerSize = Number(game.blocksTotal)
      const state = []
      const newRiskyBlocks = []
      const newBlockProbabilities = {}

      for (let i = 0; i < towerSize; i++) {
        const isRemoved = await blockMiner.isBlockRemoved(gameId, i)
        state.push({ index: i, removed: isRemoved })
        
        // Load risky block info for non-removed blocks (V3 feature)
        if (!isRemoved) {
          try {
            if (blockMiner.isBlockRisky) {
              const isRisky = await blockMiner.isBlockRisky(gameId, i)
              if (isRisky) {
                newRiskyBlocks.push(i)
              }
            }
            
            if (blockMiner.calculateCollapseProbability) {
              const probabilityBasisPoints = await blockMiner.calculateCollapseProbability(gameId, i)
              // Convert basis points (0-10000) to percentage (0-100)
              newBlockProbabilities[i] = Number(probabilityBasisPoints) / 100
            }
          } catch (error) {
            console.log("Could not load risky data (might be V2 contract):", error.message)
          }
        }
      }

      
      setTowerState(state)
      setRiskyBlocks(newRiskyBlocks)
      setBlockProbabilities(newBlockProbabilities)
    } catch (error) {
      console.error("Error loading tower state:", error)
      console.error("Error details:", error.message)
    }
  }

  const commitMove = async () => {
    if (selectedBlock === null) {
      alert("Please select a block first")
      return
    }

    try {
      setLoading(true)

      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      // Generate random salt
      const salt = ethers.randomBytes(32)
      const commitHash = ethers.keccak256(
        ethers.AbiCoder.defaultAbiCoder().encode(["uint256", "bytes32"], [selectedBlock, salt]),
      )

      const tx = await blockMiner.commitMove(gameId, commitHash)
      await tx.wait()

      // Store salt for reveal phase
      localStorage.setItem(`salt_${gameId}`, ethers.hexlify(salt))
      localStorage.setItem(`block_${gameId}`, selectedBlock.toString())

      setCommitPhase(true)
      setSelectedBlock(null)
    } catch (error) {
      console.error("Error committing move:", error)
      alert("Failed to commit move: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  const revealMove = async () => {
    try {
      setLoading(true)

      const salt = localStorage.getItem(`salt_${gameId}`)
      const blockIndex = localStorage.getItem(`block_${gameId}`)

      if (!salt || !blockIndex) {
        alert("Could not find your committed move")
        return
      }

      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)

      const tx = await blockMiner.revealMove(gameId, Number.parseInt(blockIndex), salt)
      await tx.wait()

      // Clear stored data
      localStorage.removeItem(`salt_${gameId}`)
      localStorage.removeItem(`block_${gameId}`)

      setCommitPhase(false)
      await onMoveComplete()
    } catch (error) {
      console.error("Error revealing move:", error)
      alert("Failed to reveal move: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleBlockClick = (blockIndex) => {
    if (isYourTurn && !commitPhase && !towerState[blockIndex]?.removed) {
      soundManager.playBlockSelect()
      setSelectedBlock(selectedBlock === blockIndex ? null : blockIndex)
    }
  }

  return (
    <>
      {/* Standalone 3D Tower Container */}
      <div className="tower-3d-container">

        <div className="canvas-container">
          <Canvas
            shadows
            camera={{ position: [8, 6, 8], fov: 75 }}
            style={{ 
              width: "100%", 
              height: "100%", 
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" 
            }}
            onContextMenu={(event) => {
              event.preventDefault()
              
              const rect = event.target.getBoundingClientRect()
              const y = event.clientY - rect.top
              const canvasHeight = rect.height
              
              // Convert click position to tower height (0 = bottom, towerHeight = top)
              const clickRatio = 1 - (y / canvasHeight) // Invert so top of screen = top of tower
              const targetHeight = clickRatio * towerHeight
              
              // Clamp to valid range
              const clampedHeight = Math.max(0, Math.min(targetHeight, towerHeight))
              setOrbitTargetY(clampedHeight)
            }}
          >
            <Suspense fallback={null}>
              <Tower3D
                towerState={towerState}
                selectedBlock={selectedBlock}
                onBlockClick={handleBlockClick}
                isYourTurn={isYourTurn}
                commitPhase={commitPhase}
                isCollapsed={isCollapsed}
                riskyBlocks={riskyBlocks}
                blockProbabilities={blockProbabilities}
              />
            </Suspense>
          </Canvas>
        </div>
      </div>


      {/* Move Controls Card or Game Over Screen */}
      <div className="move-controls-card">
        {game.inProgress ? (
          <>
            {isYourTurn ? (
              !commitPhase ? (
                <div className="commit-phase">
                  <div className="phase-header">
                    <h4>Your Turn - Select & Commit</h4>
                    <p>Click on a block in the 3D tower to select it, then commit your move</p>
                  </div>

                  {selectedBlock !== null && (
                    <div className="selected-block-info">
                      <span>Selected Block: #{selectedBlock + 1}</span>
                      {showProbabilities && (
                        <div className="probability-info">
                          <span>Collapse Probability: <strong>
                            {blockProbabilities[selectedBlock] !== undefined 
                              ? `${blockProbabilities[selectedBlock]}%` 
                              : 'Loading...'}
                          </strong></span>
                          <small style={{ display: 'block', color: '#666', fontSize: '10px' }}>
                            Debug: showProbs={showProbabilities.toString()}, hasProb={blockProbabilities[selectedBlock] !== undefined}
                          </small>
                        </div>
                      )}
                    </div>
                  )}

                  <button onClick={() => {
                    soundManager.playCommit()
                    commitMove()
                  }} disabled={selectedBlock === null || loading || commitCooldown} className="commit-btn">
                    {loading ? (
                      <>
                        <div className="btn-spinner"></div>
                        Committing...
                      </>
                    ) : commitCooldown ? (
                      <>Updating Tower...</>
                    ) : (
                      <>Commit Move</>
                    )}
                  </button>
                </div>
              ) : (
                <div className="reveal-phase">
                  <div className="phase-header">
                    <h4>Reveal Your Move</h4>
                    <p>Your move has been committed. Now reveal your choice to complete the turn.</p>
                  </div>

                  <button onClick={() => {
                    soundManager.playReveal()
                    revealMove()
                  }} disabled={loading} className="reveal-btn">
                    {loading ? (
                      <>
                        <div className="btn-spinner"></div>
                        Revealing...
                      </>
                    ) : (
                      <>Reveal Move</>
                    )}
                  </button>
                </div>
              )
            ) : (
              <div className="waiting-turn">
                <div className="waiting-icon"></div>
                <h4>Waiting for opponent's move...</h4>
                <p>Watch the tower and wait for the next player to make their move.</p>
              </div>
            )}
          </>
        ) : (
          <div className="game-over-display">
            <div className="game-over-header">
              {currentUser === game.winner ? (
                <>
                  <h4>You Win! 🎉</h4>
                  <p>Tower collapsed but you survived!</p>
                </>
              ) : currentUser === game.loser ? (
                <>
                  <h4>You Lose! 😔</h4>
                  <p>Your move caused the tower to collapse</p>
                </>
              ) : (
                <>
                  <h4>Game Over!</h4>
                  <p>Tower has collapsed</p>
                </>
              )}
            </div>
            <div className="game-results">
              <div className="result-item winner">
                <span className="result-label">Winner:</span>
                <span className="result-value">{game.winner ? `${game.winner.slice(0, 6)}...${game.winner.slice(-4)}` : 'Unknown'}</span>
              </div>
              <div className="result-item loser">
                <span className="result-label">Loser:</span>
                <span className="result-value">{game.loser ? `${game.loser.slice(0, 6)}...${game.loser.slice(-4)}` : 'Unknown'}</span>
              </div>
            </div>
            {game.charityMode && currentUser === game.winner && (
              <div className="charity-scroll-hint">
                <p>Scroll down to donate to charity</p>
                <div className="scroll-indicator">↓</div>
              </div>
            )}
          </div>
        )}
      </div>


      {/* Debug info (can be removed in production) */}
    </>
  )
}

export default TowerView
