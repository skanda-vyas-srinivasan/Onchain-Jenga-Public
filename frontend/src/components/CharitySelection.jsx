import { useState } from 'react'
import { ethers } from 'ethers'
import { useWeb3 } from '../hooks/useWeb3'
import { CONTRACT_ADDRESSES, BLOCK_MINER_ABI } from '../contracts/contracts'

const CharitySelection = ({ gameId, pooledAmount, onCharityChosen }) => {
  const { signer } = useWeb3()
  const [charityAddress, setCharityAddress] = useState('')
  const [loading, setLoading] = useState(false)

  const presetCharities = [
    { name: 'Red Cross', address: '0x742d35Cc6634C0532925a3b8D5C5b8d31E42A95b' },
    { name: 'UNICEF', address: '0x742d35Cc6634C0532925a3b8D5C5b8d31E42A95c' },
    { name: 'Doctors Without Borders', address: '0x742d35Cc6634C0532925a3b8D5C5b8d31E42A95d' },
  ]

  const selectCharity = async (address) => {
    if (!ethers.isAddress(address)) {
      alert('Please enter a valid Ethereum address')
      return
    }

    try {
      setLoading(true)

      const blockMiner = new ethers.Contract(
        CONTRACT_ADDRESSES.BLOCK_MINER,
        BLOCK_MINER_ABI,
        signer
      )

      const tx = await blockMiner.chooseCharity(gameId, address)
      await tx.wait()

      alert(`Successfully sent ${ethers.formatEther(pooledAmount)} FJT to ${address}!`)
      onCharityChosen()

    } catch (error) {
      console.error('Error selecting charity:', error)
      alert('Failed to send to charity: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="charity-selection">
      <h4>🎉 You Won! Choose a charity to receive {ethers.formatEther(pooledAmount)} FJT:</h4>
      
      <div className="preset-charities">
        <h5>Quick Select:</h5>
        {presetCharities.map((charity) => (
          <button
            key={charity.address}
            onClick={() => selectCharity(charity.address)}
            disabled={loading}
            className="charity-btn"
          >
            {charity.name}
          </button>
        ))}
      </div>

      <div className="custom-charity">
        <h5>Or enter a custom address:</h5>
        <div className="charity-input">
          <input
            type="text"
            value={charityAddress}
            onChange={(e) => setCharityAddress(e.target.value)}
            placeholder="0x..."
            disabled={loading}
          />
          <button
            onClick={() => selectCharity(charityAddress)}
            disabled={loading || !charityAddress}
            className="primary-btn"
          >
            {loading ? 'Sending...' : 'Send to Charity'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CharitySelection
