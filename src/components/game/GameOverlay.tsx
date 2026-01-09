"use client";

import { useState, useEffect } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import { useGameState } from "@/src/hooks/useGameState";
import { Trophy, Target, DollarSign, Wallet } from "lucide-react";
import { createMovementWallet } from "@/src/lib/privy-movement";
import { getAptosPublicKey, signAndSubmitTransaction } from "@/src/lib/movement/privy-transactions";
import { buildCreateGameTransaction } from "@/src/lib/movement/transactions";
import { getTokenBalance } from "@/src/lib/wallet/aptos-wallet";
import { TOKEN_METADATA_ADDRESS } from "@/src/config/contract-constants";
import { CONTRACT_ADDRESS } from "@/src/lib/aptos";
import { formatCurrency, hasMinimumBalance, GAME_CONFIG } from "@/src/config/game-constants";
import { BackgroundMusic } from "./BackgroundMusic";

export function GameOverlay() {
    const {
        balance,
        bet,
        multiplier,
        isPlaying,
        message,
        messageType,
        setBet,
        startGame,
        isDeathCup,
        onPlayAgain,
    } = useGameState();

    // Privy wallet state
    const { login, logout, authenticated, user, getAccessToken } = usePrivy();
    const { createWallet } = useCreateWallet();
    const { signRawHash } = useSignRawHash();
    const [walletBalance, setWalletBalance] = useState<string>('0');
    const [isCreatingWallet, setIsCreatingWallet] = useState(false);
    const [isLoadingBalance, setIsLoadingBalance] = useState(false);
    const [showModeSelector, setShowModeSelector] = useState(true);
    const [isRealMoneyMode, setIsRealMoneyMode] = useState(false);
    const [isStartingGame, setIsStartingGame] = useState(false);
    const [gameError, setGameError] = useState<string | null>(null);
    
    // Game state for real money mode
    const [gameId, setGameId] = useState<string>('');
    const [commitment, setCommitment] = useState<string>('');

    // Store Privy refs in window for cashout hook to access
    useEffect(() => {
        if (user) {
            (window as any).__privyUser = user;
        }
        if (signRawHash) {
            (window as any).__privySignRawHash = signRawHash;
        }
    }, [user, signRawHash]);

    // Get wallet address
    const aptosWallet = user?.linkedAccounts?.find(
        (account: any) => account.chainType === 'aptos'
    ) as any;
    const walletAddress = aptosWallet?.address;

    // Load balance when wallet connected
    useEffect(() => {
        if (walletAddress) {
            console.log('[GameOverlay] Wallet detected, loading balance for:', walletAddress);
            loadBalance();
        }
    }, [walletAddress]);

    const loadBalance = async () => {
        if (!walletAddress) {
            console.log('[GameOverlay] No wallet address, skipping balance load');
            return;
        }
        
        try {
            setIsLoadingBalance(true);
            console.log('[GameOverlay] Fetching balance from contract:', {
                tokenMetadata: TOKEN_METADATA_ADDRESS,
                wallet: walletAddress,
                contract: CONTRACT_ADDRESS
            });
            
            const bal = await getTokenBalance(TOKEN_METADATA_ADDRESS, walletAddress, CONTRACT_ADDRESS);
            console.log('[GameOverlay] Balance fetched successfully:', bal);
            setWalletBalance(bal);
        } catch (err) {
            console.error('[GameOverlay] Failed to load balance:', err);
            setWalletBalance('0');
        } finally {
            setIsLoadingBalance(false);
        }
    };

    const handleCreateWallet = async () => {
        if (!authenticated || !user) return;
        try {
            setIsCreatingWallet(true);
            await createMovementWallet(user, createWallet);
            await loadBalance();
        } catch (err) {
            console.error('Failed to create wallet:', err);
            setGameError(err instanceof Error ? err.message : 'Failed to create wallet');
        } finally {
            setIsCreatingWallet(false);
        }
    };

    const startRealMoneyGame = async () => {
        if (!walletAddress || !hasMinimumBalance(walletBalance)) {
            setGameError('Insufficient balance. Need 50 USDC minimum.');
            return;
        }

        try {
            console.log('[GameOverlay] Starting real money game');
            setIsStartingGame(true);
            setGameError(null);
            
            // 1. Generate player seed and tiles array
            // Generate random tiles array (5 rounds with 2-7 tiles each)
            const tilesArray = Array.from({ length: 5 }, () => 
                Math.floor(Math.random() * 6) + 2 // Random between 2-7
            );
            console.log('[GameOverlay] Generated tilesArray:', tilesArray);

            const betAmountInBaseUnits = GAME_CONFIG.DEFAULT_BET; // 50 USDC

            // 1. Generate player seed
            const playerSeed = (`0x` + Array.from({ length: 64 }, () =>
                Math.floor(Math.random() * 16).toString(16)
            ).join('')) as `0x${string}`;
            console.log('[GameOverlay] Generated playerSeed:', playerSeed);

            console.log('[GameOverlay] Starting real money game with:', { playerSeed, tilesArray, betAmountInBaseUnits });

            // 2. Call backend API to create game
            const token = await getAccessToken();
            if (!token) {
                throw new Error('Failed to get authentication token. Please try logging in again.');
            }

            console.log('[GameOverlay] Calling /api/game/start with auth token');
            const response = await fetch('/api/game/start', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    playerSeed,
                    tilesArray,
                    betAmount: betAmountInBaseUnits,
                }),
            });

            // Check for auth errors
            if (response.status === 401) {
                throw new Error('Authentication failed. Please reconnect your wallet and try again.');
            }

            // Check for server errors
            if (!response.ok) {
                const errorText = await response.text();
                console.error('[GameOverlay] API error:', response.status, errorText);
                throw new Error(`Server error (${response.status}). Check if MongoDB is connected and backend is running properly.`);
            }

            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to create game on backend');
            }

            console.log('[GameOverlay] Backend game created:', data.data);
            setGameId(data.data.gameId);
            setCommitment(data.data.commitment);

            // 3. Get public key and build transaction
            const publicKey = getAptosPublicKey(user);
            if (!publicKey) {
                throw new Error("Could not retrieve wallet public key");
            }

            const createGameTx = buildCreateGameTransaction(
                data.data.gameId,
                data.data.commitment,
                playerSeed,
                tilesArray,
                betAmountInBaseUnits
            );

            console.log('[GameOverlay] Signing create_game transaction');

            // 4. Sign and submit transaction
            const txHash = await signAndSubmitTransaction(
                createGameTx,
                walletAddress,
                publicKey,
                signRawHash
            );

            console.log('[GameOverlay] Transaction submitted:', txHash);

            // 5. Confirm transaction on backend
            console.log('[GameOverlay] Confirming transaction with backend');
            const confirmResponse = await fetch('/api/game/confirm', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    gameId: data.data.gameId,
                    txHash,
                }),
            });

            if (!confirmResponse.ok) {
                throw new Error('Failed to confirm transaction');
            }

            console.log('[GameOverlay] Game confirmed and ready to play!');

            // 6. Initialize real money game state
            const { useRealMoneyGame } = await import('@/src/hooks/useRealMoneyGame');
            const { initializeGame } = useRealMoneyGame.getState();
            
            // Store getAccessToken in window for the hook to use
            (window as any).__privyGetAccessToken = getAccessToken;
            
            initializeGame(data.data.gameId, tilesArray, betAmountInBaseUnits);

            // 7. Update balance and transition to game
            await loadBalance();
            setShowModeSelector(false);
            setIsRealMoneyMode(true);

        } catch (err) {
            console.error('[GameOverlay] Failed to start real money game:', err);
            setGameError(err instanceof Error ? err.message : 'Failed to start game');
        } finally {
            setIsStartingGame(false);
        }
    };

    const handleStartGame = () => {
        if (bet > balance) {
            alert("Not enough funds!");
            return;
        }
        setShowModeSelector(false);
        startGame();
    };

    const handlePlayAgain = () => {
        if (onPlayAgain) {
            onPlayAgain();
        }
    };

    const handleModeSelect = (realMoney: boolean) => {
        setIsRealMoneyMode(realMoney);
        if (!realMoney) {
            // Demo mode - can start immediately
            setShowModeSelector(false);
        }
    };

    // Check if can play real money
    const canPlayRealMoney = authenticated && walletAddress && hasMinimumBalance(walletBalance);

    // Determine button content
    const getButtonContent = () => {
        if (isDeathCup) {
            return { text: "Play Again", action: handlePlayAgain, disabled: false };
        }
        if (isPlaying) {
            return { text: "Click a Cup...", action: handleStartGame, disabled: true };
        }
        return { text: "Shuffle & Play", action: handleStartGame, disabled: bet > balance };
    };

    const buttonContent = getButtonContent();

    return (
        <div className="fixed inset-0 pointer-events-none flex flex-col justify-between z-10">
            {/* Mode Selector Modal */}
            {showModeSelector && !isPlaying && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 pointer-events-auto">
                    <div className="bg-[#1a1a2e] p-8 rounded-xl max-w-4xl w-full mx-4" style={{boxShadow: '0 0 40px rgba(148, 0, 211, 0.5)'}}>
                        <h2 className="text-3xl font-bold text-center mb-6 text-neon-cyan neon-text-cyan">
                            Choose Game Mode
                        </h2>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Demo Mode */}
                            <button
                                onClick={() => handleModeSelect(false)}
                                className="bg-[#16213e] p-6 rounded-lg border-2 border-neon-cyan hover:bg-[#1e2a47] transition-all"
                                style={{boxShadow: '0 0 20px rgba(0, 255, 255, 0.3)'}}
                            >
                                <div className="text-4xl mb-3">🎮</div>
                                <h3 className="text-xl font-bold mb-2 text-neon-cyan">Demo Mode</h3>
                                <p className="text-gray-400 text-sm mb-3">Play for free to learn the game</p>
                                <ul className="text-left text-xs space-y-1 text-gray-500">
                                    <li>✓ No wallet required</li>
                                    <li>✓ Unlimited practice rounds</li>
                                    <li>✓ No real money involved</li>
                                </ul>
                            </button>

                            {/* Real Money Mode */}
                            <div className="bg-[#16213e] p-6 rounded-lg border-2 border-neon-pink relative"
                                style={{boxShadow: '0 0 20px rgba(255, 20, 147, 0.3)'}}>
                                <div className="text-4xl mb-3">💰</div>
                                <h3 className="text-xl font-bold mb-2 text-neon-pink">Real Money Mode</h3>
                                <p className="text-gray-400 text-sm mb-3">Play with real USDC on Movement</p>
                                
                                {/* Wallet Connection UI */}
                                {!authenticated ? (
                                    <button
                                        onClick={login}
                                        className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white px-4 py-2 rounded-lg hover:from-pink-600 hover:to-purple-700 transition-all text-sm"
                                    >
                                        Connect Wallet
                                    </button>
                                ) : !walletAddress ? (
                                    <button
                                        onClick={handleCreateWallet}
                                        disabled={isCreatingWallet}
                                        className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all text-sm disabled:opacity-50"
                                    >
                                        {isCreatingWallet ? 'Creating...' : 'Create Movement Wallet'}
                                    </button>
                                ) : canPlayRealMoney ? (
                                    <>
                                        <div className="mb-2 text-xs text-gray-400 flex items-center justify-between">
                                            <span>Balance: {isLoadingBalance ? 'Loading...' : `${formatCurrency(walletBalance)} USDC`}</span>
                                            <button
                                                onClick={loadBalance}
                                                disabled={isLoadingBalance}
                                                className="text-neon-cyan hover:text-neon-pink transition-colors disabled:opacity-50"
                                                title="Refresh balance"
                                            >
                                                🔄
                                            </button>
                                        </div>
                                        <button
                                            onClick={startRealMoneyGame}
                                            disabled={isStartingGame}
                                            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-lg hover:from-green-600 hover:to-emerald-700 transition-all text-sm disabled:opacity-50"
                                        >
                                            {isStartingGame ? 'Starting Game...' : '✓ Play for 50 USDC'}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <div className="mb-2 text-xs text-gray-400 flex items-center justify-between">
                                            <span>Balance: {isLoadingBalance ? 'Loading...' : `${formatCurrency(walletBalance)} USDC`}</span>
                                            <button
                                                onClick={loadBalance}
                                                disabled={isLoadingBalance}
                                                className="text-neon-cyan hover:text-neon-pink transition-colors disabled:opacity-50"
                                                title="Refresh balance"
                                            >
                                                🔄
                                            </button>
                                        </div>
                                        <div className="text-xs text-orange-400">
                                            Need 50 USDC minimum
                                        </div>
                                    </>
                                )}
                                
                                <ul className="text-left text-xs space-y-1 text-gray-500 mt-3">
                                    <li className={authenticated ? 'text-green-400' : 'text-gray-500'}>
                                        {authenticated ? '✓' : '✗'} Wallet connected
                                    </li>
                                    <li className={canPlayRealMoney ? 'text-green-400' : 'text-gray-500'}>
                                        {canPlayRealMoney ? '✓' : '✗'} Minimum 50 USDC
                                    </li>
                                    <li className="text-gray-400">💎 Win real money</li>
                                </ul>
                            </div>
                        </div>

                        {/* Error Display */}
                        {gameError && (
                            <div className="mt-4 bg-red-900 bg-opacity-50 border border-red-500 rounded-lg p-3">
                                <p className="text-sm text-red-200">{gameError}</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Top HUD */}
            <div className="hud-panel p-5">
                <h1 className="text-3xl font-bold text-neon-cyan tracking-wider uppercase m-0 neon-text-cyan">
                    CUPS FUN
                </h1>
                <div className="flex items-center gap-2 mt-2 text-lg">
                    <DollarSign className="w-5 h-5 text-neon-pink" />
                    <span className="text-white">
                        {isRealMoneyMode ? (
                            <>
                                Wallet: <span className="text-neon-cyan font-bold">{formatCurrency(walletBalance)} USDC</span>
                            </>
                        ) : (
                            <>
                                Balance: <span className="text-neon-pink font-bold">${balance}</span>
                            </>
                        )}
                    </span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-lg">
                    <Trophy className="w-5 h-5 text-neon-cyan" />
                    <span className="text-white">
                        Multiplier: <span className="text-neon-cyan font-bold">x{multiplier}</span>
                    </span>
                </div>
                {isRealMoneyMode && (
                    <div className="text-xs text-orange-400 mt-1">💰 Real Money Mode</div>
                )}
                {!isRealMoneyMode && !isPlaying && !showModeSelector && (
                    <div className="text-xs text-blue-400 mt-1">🎮 Demo Mode</div>
                )}
            </div>

            {/* Bottom Controls */}
            {!isRealMoneyMode && (
                <div className="hud-panel hud-controls p-5 pb-10 text-center pointer-events-auto">
                    <div className="flex items-center justify-center gap-4 mb-4">
                        <label className="text-white text-lg flex items-center gap-2">
                            <Target className="w-5 h-5 text-neon-pink" />
                            BET: $
                        </label>
                        <input
                            type="number"
                            value={bet}
                            onChange={(e) => setBet(parseInt(e.target.value) || 0)}
                            min={10}
                            disabled={isPlaying || isDeathCup}
                            className="neon-input"
                        />
                        <button
                            onClick={buttonContent.action}
                            disabled={buttonContent.disabled}
                            className="neon-button"
                        >
                            {buttonContent.text}
                        </button>
                    </div>
                </div>
            )}

            {/* Background Music with Mute Button */}
            <BackgroundMusic isPlaying={isPlaying || isRealMoneyMode} />
        </div>
    );
}
