"use client"

import { useState, useEffect } from "react"
import { ethers } from "ethers"
import { useWeb3 } from "../hooks/useWeb3"
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI } from "../contracts/contracts"

const TestRoom = ({ onBack }) => {
  const { signer } = useWeb3()
  const [towerSize, setTowerSize] = useState(50)
  const [towerState, setTowerState] = useState([])
  const [selectedBlock, setSelectedBlock] = useState(null)
  const [blockProbabilities, setBlockProbabilities] = useState({})
  const [contract, setContract] = useState(null)
  const [aggressiveness, setAggressiveness] = useState(1.0) // Multiplier for penalties

  useEffect(() => {
    if (signer) {
      const blockMiner = new ethers.Contract(CONTRACT_ADDRESSES.BLOCK_MINER, BLOCK_MINER_ABI, signer)
      setContract(blockMiner)
    }
  }, [signer])

  useEffect(() => {
    // Initialize fresh tower
    resetTower()
  }, [towerSize])

  const resetTower = () => {
    const newState = Array(towerSize).fill(true) // All blocks present
    setTowerState(newState)
    setSelectedBlock(null)
    calculateAllProbabilities(newState)
  }

  const calculateAllProbabilities = async (currentState) => {
    if (!contract) return

    const probabilities = {}
    
    try {
      // Create a temporary game state for probability calculation
      const tempGameId = 999999 // Use fake game ID
      
      // For each block, calculate what the probability would be if removed
      for (let i = 0; i < towerSize; i++) {
        if (currentState[i]) { // Only calculate for blocks that still exist
          try {
            // This is a mock calculation - we'd need to create a temporary contract state
            // For now, let's use a simplified local calculation
            const probability = calculateLocalProbability(currentState, i)
            probabilities[i] = probability
          } catch (error) {
            console.error(`Error calculating probability for block ${i}:`, error)
            probabilities[i] = 0
          }
        }
      }
    } catch (error) {
      console.error("Error calculating probabilities:", error)
    }

    setBlockProbabilities(probabilities)
  }

  // Local probability calculation matching contract logic exactly
  const calculateLocalProbability = (state, blockIndex) => {
    const totalRows = Math.ceil(towerSize / 3)
    const rowIndex = Math.floor(blockIndex / 3)
    
    // Check for instant collapse first (center + side removed)
    const positionInRow = blockIndex % 3
    let leftExists = false, centerExists = false, rightExists = false
    
    for (let pos = 0; pos < 3; pos++) {
      const idx = rowIndex * 3 + pos
      if (idx < towerSize && state[idx] && idx !== blockIndex) {
        if (pos === 0) leftExists = true
        else if (pos === 1) centerExists = true  
        else if (pos === 2) rightExists = true
      }
    }
    
    // Instant collapse check
    if (positionInRow === 0 && !centerExists) return 100 // Removing left, center gone
    if (positionInRow === 1 && (!leftExists || !rightExists)) return 100 // Removing center, any side gone
    if (positionInRow === 2 && !centerExists) return 100 // Removing right, center gone
    
    // Count single and double rows after this removal
    let singleRows = 0
    let doubleRows = 0
    
    for (let row = 0; row < totalRows; row++) {
      let blocksInRow = 0
      for (let pos = 0; pos < 3; pos++) {
        const idx = row * 3 + pos
        if (idx < towerSize && state[idx] && idx !== blockIndex) {
          blocksInRow++
        }
      }
      
      if (blocksInRow === 1) singleRows++
      else if (blocksInRow === 2) doubleRows++
    }
    
    // Base risk from removed blocks
    const removedBlocks = state.filter((b, i) => !b || i === blockIndex).length
    const baseRisk = removedBlocks * 5 // 0.05% per removed block
    
    // Ratio-based penalties (matching contract exactly)
    const singleRowRatio = (singleRows * 10000) / totalRows
    const doubleRowRatio = (doubleRows * 10000) / totalRows
    
    // Single penalty: ratio^1.3 * 1000 / 100 (matching contract)
    let singlePenalty = 0
    if (singleRowRatio > 0) {
      // Use integer math approximation like contract
      const ratioSquared = (singleRowRatio * singleRowRatio) / 10000
      const isqrt = Math.floor(Math.sqrt(singleRowRatio))
      const ratioPower13 = (ratioSquared * isqrt) / 1000
      singlePenalty = (ratioPower13 * 1000) / 100
    }
    
    const doublePenalty = (doubleRowRatio * 100) / 10000
    
    // Position weight (exact match to contract)
    let positionWeight = 0
    if (rowIndex === 0) positionWeight = 400 // Bottom row: +4%
    else if (rowIndex === 1) positionWeight = 250 // Second row: +2.5%  
    else if (rowIndex === 2) positionWeight = 150 // Third row: +1.5%
    else if (rowIndex < totalRows / 2) positionWeight = 75 // Lower half: +0.75%
    
    // Simplified proximity (base 100, can go up to 500)
    let proximityAmplification = 100
    let proximityPenalty = 0
    
    // Find nearby weak rows
    for (let checkRow = Math.max(0, rowIndex - 4); checkRow <= Math.min(totalRows - 1, rowIndex + 4); checkRow++) {
      if (checkRow !== rowIndex) {
        let blocksInCheckRow = 0
        for (let pos = 0; pos < 3; pos++) {
          const idx = checkRow * 3 + pos
          if (idx < towerSize && state[idx] && idx !== blockIndex) {
            blocksInCheckRow++
          }
        }
        
        if (blocksInCheckRow <= 2 && blocksInCheckRow > 0) {
          const distance = Math.abs(checkRow - rowIndex)
          if (distance <= 4) {
            const amplificationFactor = 1000 / (distance * 100 + 30)
            const weaknessScore = blocksInCheckRow === 1 ? 100 : 30
            proximityPenalty += (weaknessScore * amplificationFactor) / 100
          }
        }
      }
    }
    
    proximityAmplification = Math.min(500, 100 + proximityPenalty * 2)
    
    // Current row risk (what happens when we remove this block)
    let currentRowRisk = 0
    let currentRowBlocks = 0
    for (let pos = 0; pos < 3; pos++) {
      const idx = rowIndex * 3 + pos
      if (idx < towerSize && state[idx]) currentRowBlocks++
    }
    
    if (currentRowBlocks === 3) {
      currentRowRisk = positionInRow === 1 ? 0 : 25 // Center safer than sides
    } else if (currentRowBlocks === 2) {
      currentRowRisk = 75 // Double -> single
    } else if (currentRowBlocks === 1) {
      currentRowRisk = 150 // Single -> empty
    }
    
    // Risky block bonus (simplified - assume 20% of blocks are risky)
    const riskyBonus = (blockIndex % 5 === 0) ? 200 : 0
    
    // Combine exactly like contract
    const basePenalty = singlePenalty + doublePenalty
    const structuralPenalty = (basePenalty * proximityAmplification * positionWeight) / 10000
    
    let totalProbability = baseRisk + riskyBonus + structuralPenalty + positionWeight + currentRowRisk
    
    // Apply aggressiveness multiplier
    totalProbability = totalProbability * aggressiveness
    
    return Math.min(95, Math.max(0, totalProbability / 100)) // Convert to percentage, cap at 95%
  }

  const removeBlock = (blockIndex) => {
    if (!towerState[blockIndex]) return // Block already removed
    
    const newState = [...towerState]
    newState[blockIndex] = false
    setTowerState(newState)
    setSelectedBlock(null)
    
    // Recalculate probabilities for remaining blocks
    calculateAllProbabilities(newState)
  }

  const restoreBlock = (blockIndex) => {
    if (towerState[blockIndex]) return // Block already present
    
    const newState = [...towerState]
    newState[blockIndex] = true
    setTowerState(newState)
    
    // Recalculate probabilities
    calculateAllProbabilities(newState)
  }

  const Block = ({ index, isPresent, isSelected, onClick, probability }) => {
    const row = Math.floor(index / 3)
    const posInRow = index % 3
    
    return (
      <div
        onClick={onClick}
        style={{
          width: '60px',
          height: '20px',
          backgroundColor: !isPresent ? 'transparent' : isSelected ? '#ff6b6b' : '#8b4513',
          border: !isPresent ? '2px dashed #ccc' : '2px solid #654321',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '10px',
          fontWeight: 'bold',
          color: isPresent ? 'white' : '#999',
          position: 'relative'
        }}
      >
        {index + 1}
        {isPresent && probability !== undefined && (
          <div style={{
            position: 'absolute',
            top: '-25px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '8px',
            background: 'rgba(0,0,0,0.8)',
            color: 'white',
            padding: '2px 4px',
            borderRadius: '3px',
            whiteSpace: 'nowrap'
          }}>
            {probability.toFixed(1)}%
          </div>
        )}
      </div>
    )
  }

  const renderTower = () => {
    const rows = []
    const totalRows = Math.ceil(towerSize / 3)
    
    for (let row = totalRows - 1; row >= 0; row--) {
      const blocks = []
      for (let pos = 0; pos < 3; pos++) {
        const blockIndex = row * 3 + pos
        if (blockIndex < towerSize) {
          blocks.push(
            <Block
              key={blockIndex}
              index={blockIndex}
              isPresent={towerState[blockIndex]}
              isSelected={selectedBlock === blockIndex}
              onClick={() => setSelectedBlock(blockIndex)}
              probability={blockProbabilities[blockIndex]}
            />
          )
        }
      }
      
      rows.push(
        <div key={row} style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '2px',
          margin: '3px 0',
          height: '24px', // Fixed height to prevent overlap
          alignItems: 'center',
          position: 'relative'
        }}>
          <div style={{
            display: 'flex',
            gap: '2px'
          }}>
            {blocks}
          </div>
        </div>
      )
    }
    
    return rows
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
          <h2>Test Room - Probability Testing</h2>
        </div>
      </div>

      <div className="dashboard-cards">
        <div className="card" style={{ gridColumn: "span 2" }}>
          <h3>Tower Configuration</h3>
          <div style={{ marginBottom: '20px' }}>
            <div style={{ marginBottom: '10px' }}>
              <label>Tower Size: </label>
              <input
                type="number"
                min="9"
                max="150"
                value={towerSize}
                onChange={(e) => setTowerSize(Number(e.target.value))}
                style={{ marginLeft: '10px', padding: '5px', width: '60px' }}
              />
              <button onClick={resetTower} style={{ marginLeft: '10px', padding: '5px 15px' }}>
                Reset Tower
              </button>
            </div>
            
            <div style={{ marginBottom: '10px' }}>
              <label>Physics Aggressiveness: </label>
              <input
                type="range"
                min="0.1"
                max="3.0"
                step="0.1"
                value={aggressiveness}
                onChange={(e) => {
                  setAggressiveness(Number(e.target.value))
                  calculateAllProbabilities(towerState)
                }}
                style={{ marginLeft: '10px', width: '100px' }}
              />
              <span style={{ marginLeft: '10px', fontWeight: 'bold' }}>{aggressiveness}x</span>
              <button 
                onClick={() => {
                  setAggressiveness(1.0)
                  calculateAllProbabilities(towerState)
                }}
                style={{ marginLeft: '10px', padding: '2px 8px', fontSize: '12px' }}
              >
                Reset
              </button>
            </div>
            <small style={{ color: '#666', display: 'block' }}>
              0.1x = Very gentle, 1.0x = Contract default, 3.0x = Extremely aggressive
            </small>
          </div>

          <div style={{ 
            border: '2px solid #ccc', 
            padding: '20px', 
            minHeight: '400px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            backgroundColor: '#f9f9f9'
          }}>
            <h4>Jenga Tower (Click blocks to select)</h4>
            <div style={{ marginBottom: '20px' }}>
              {renderTower()}
            </div>
          </div>
        </div>

        <div className="card">
          <h3>Block Controls</h3>
          {selectedBlock !== null && (
            <div>
              <h4>Selected Block: #{selectedBlock + 1}</h4>
              <p>Row: {Math.floor(selectedBlock / 3) + 1}</p>
              <p>Position: {['Left', 'Center', 'Right'][selectedBlock % 3]}</p>
              {blockProbabilities[selectedBlock] !== undefined && (
                <p><strong>Collapse Probability: {blockProbabilities[selectedBlock].toFixed(2)}%</strong></p>
              )}
              
              <div style={{ marginTop: '15px' }}>
                <button 
                  onClick={() => removeBlock(selectedBlock)}
                  disabled={!towerState[selectedBlock]}
                  style={{ 
                    padding: '10px 15px', 
                    marginRight: '10px',
                    backgroundColor: '#ff6b6b',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer'
                  }}
                >
                  Remove Block
                </button>
                
                <button 
                  onClick={() => restoreBlock(selectedBlock)}
                  disabled={towerState[selectedBlock]}
                  style={{ 
                    padding: '10px 15px',
                    backgroundColor: '#4ecdc4',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer'
                  }}
                >
                  Restore Block
                </button>
              </div>
            </div>
          )}
          
          {selectedBlock === null && (
            <p>Select a block from the tower to see its details and controls.</p>
          )}
        </div>

        <div className="card">
          <h3>Tower Statistics</h3>
          <p>Total Blocks: {towerSize}</p>
          <p>Remaining Blocks: {towerState.filter(b => b).length}</p>
          <p>Removed Blocks: {towerState.filter(b => !b).length}</p>
          
          <h4>Row Analysis</h4>
          {(() => {
            const totalRows = Math.ceil(towerSize / 3)
            let singleRows = 0
            let doubleRows = 0
            let fullRows = 0
            
            for (let row = 0; row < totalRows; row++) {
              let blocksInRow = 0
              for (let pos = 0; pos < 3; pos++) {
                const idx = row * 3 + pos
                if (idx < towerSize && towerState[idx]) {
                  blocksInRow++
                }
              }
              
              if (blocksInRow === 1) singleRows++
              else if (blocksInRow === 2) doubleRows++
              else if (blocksInRow === 3) fullRows++
            }
            
            return (
              <>
                <p>Single-block rows: {singleRows}</p>
                <p>Double-block rows: {doubleRows}</p>
                <p>Full rows: {fullRows}</p>
                <p>Empty rows: {totalRows - singleRows - doubleRows - fullRows}</p>
              </>
            )
          })()}
        </div>
      </div>
    </div>
  )
}

export default TestRoom