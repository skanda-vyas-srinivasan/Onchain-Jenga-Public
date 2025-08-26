import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

export const useWeb3 = () => {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert('Please install MetaMask to use this app');
      return;
    }

    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      
      setProvider(provider);
      setSigner(signer);
      setAccount(accounts[0]);
      setIsConnected(true);
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = async () => {
    try {
      // Try to revoke permissions in MetaMask
      if (window.ethereum && window.ethereum.request) {
        try {
          await window.ethereum.request({
            method: 'wallet_revokePermissions',
            params: [{ eth_accounts: {} }]
          });
          console.log('Permissions revoked in MetaMask');
        } catch (revokeError) {
          console.log('MetaMask revoke not supported or failed, clearing app state only');
        }
      }
      
      // Clear app state
      setProvider(null);
      setSigner(null);
      setAccount(null);
      setIsConnected(false);
      
      // Clear any cached game data
      const gameKeys = Object.keys(localStorage).filter(key => 
        key.startsWith('salt_') || key.startsWith('block_')
      );
      gameKeys.forEach(key => localStorage.removeItem(key));
      
      console.log('Wallet disconnected');
    } catch (error) {
      console.error('Error disconnecting:', error);
    }
  };

  // Check if already connected on page load
  useEffect(() => {
    const checkConnection = async () => {
      if (window.ethereum) {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const accounts = await provider.send("eth_accounts", []);
          
          if (accounts.length > 0) {
            const signer = await provider.getSigner();
            setProvider(provider);
            setSigner(signer);
            setAccount(accounts[0]);
            setIsConnected(true);
          }
        } catch (error) {
          console.error('Failed to check connection:', error);
        }
      }
      setInitializing(false);
    };

    checkConnection();
  }, []);

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts) => {
        if (accounts.length === 0) {
          disconnectWallet();
        } else {
          setAccount(accounts[0]);
          setIsConnected(true);
        }
      });

      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    }
  }, []);

  return {
    provider,
    signer,
    account,
    isConnected,
    loading,
    initializing,
    connectWallet,
    disconnectWallet
  };
};
