"use client";

/**
 * Test Page for TrustMeBro API
 * Complete testing interface for all game functionality
 */

import { useState, useEffect } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import type {
  ApiResponse,
  StartGameResponse,
  PlayRoundResponse,
  CashoutResponse,
  GameStateResponse,
  UserStatsResponse,
  LeaderboardResponse,
  UserResponse,
  ContractLimitsResponse,
  MintResponse,
  ActiveGameResponse,
  ConfirmResponse,
} from "@/src/lib/api/types";
import { GAME_CONTRACT_MODULE, TOKEN_METADATA_ADDRESS } from "@/src/config/contract-constants";
import { buildFaucetTransaction, buildCreateGameTransaction, buildCashoutTransaction } from "@/src/lib/movement/transactions";
import { getMovementWalletAddress, getTokenBalance, formatBalance } from "@/src/lib/wallet/aptos-wallet";
import { aptos, getExplorerUrl, CONTRACT_ADDRESS } from "@/src/lib/aptos";
import { createMovementWallet } from "@/src/lib/privy-movement";
import { signAndSubmitTransaction, getAptosPublicKey } from "@/src/lib/movement/privy-transactions";

export default function TestPage() {
  const { login, logout, authenticated, user, getAccessToken } = usePrivy();
  const { createWallet } = useCreateWallet();
  const { signRawHash } = useSignRawHash();

  // Movement wallet state
  const [movementAddress, setMovementAddress] = useState<string | null>(null);
  const [tokenBalance, setTokenBalance] = useState<string>("0");
  const [isCreatingWallet, setIsCreatingWallet] = useState(false);
  const [isFaucetLoading, setIsFaucetLoading] = useState(false);
  const [faucetError, setFaucetError] = useState<string | null>(null);
  const [faucetResponse, setFaucetResponse] = useState<{success: boolean; message: string; hash?: string} | null>(null);
  const [mintError, setMintError] = useState<string | null>(null);
  const [mintResponse, setMintResponse] = useState<{success: boolean; message: string; data?: {hash: string}} | null>(null);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [approveResponse, setApproveResponse] = useState<{success: boolean; message: string; data?: {hash: string}} | null>(null);

  // Section-specific loading and response states
  const [statsResponse, setStatsResponse] =
    useState<ApiResponse<UserStatsResponse> | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [createResponse, setCreateResponse] =
    useState<ApiResponse<StartGameResponse> | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [confirmResponse, setConfirmResponse] =
    useState<ApiResponse<ConfirmResponse> | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [gameStateResponse, setGameStateResponse] =
    useState<ApiResponse<GameStateResponse> | null>(null);
  const [gameStateError, setGameStateError] = useState<string | null>(null);
  const [playResponse, setPlayResponse] =
    useState<ApiResponse<PlayRoundResponse> | null>(null);
  const [playError, setPlayError] = useState<string | null>(null);
  const [cashoutResponse, setCashoutResponse] = useState<ApiResponse<
    CashoutResponse & { cashoutTxHash?: string }
  > | null>(null);
  const [cashoutError, setCashoutError] = useState<string | null>(null);

  // Test form states
  const [playerSeed, setPlayerSeed] = useState(
    "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef"
  );
  const [tilesArray, setTilesArray] = useState(
    "3,4,3,2,3,4,5,4,4,4,5,5,5,5,5,2,2,2,2,2"
  ); // 20 rounds: 2-5 tiles (inclusive)
  const [betAmount, setBetAmount] = useState("10000000");
  const [gameId, setGameId] = useState("");
  const [commitment, setCommitment] = useState("");
  const [txHash, setTxHash] = useState("");
  const [roundIndex, setRoundIndex] = useState("0");
  const [tileChoice, setTileChoice] = useState("0");
  const [isSendingTx, setIsSendingTx] = useState(false);
  const [isMinting, setIsMinting] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isCashingOut, setIsCashingOut] = useState(false);
  const [contractLimits, setContractLimits] =
    useState<ApiResponse<ContractLimitsResponse> | null>(null);
  const [leaderboardResponse, setLeaderboardResponse] =
    useState<ApiResponse<LeaderboardResponse> | null>(null);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [leaderboardSortBy, setLeaderboardSortBy] =
    useState<string>("highestPayout");
  const [leaderboardLimit, setLeaderboardLimit] = useState<string>("10");
  const [userResponse, setUserResponse] =
    useState<ApiResponse<UserResponse> | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [activeGameResponse, setActiveGameResponse] =
    useState<ApiResponse<ActiveGameResponse> | null>(null);
  const [activeGameError, setActiveGameError] = useState<string | null>(null);

  const callAPI = async <T = Record<string, unknown>,>(
    endpoint: string,
    method: string = "GET",
    body?: Record<string, unknown>,
    setResponse?: (data: ApiResponse<T> | null) => void,
    setError?: (error: string | null) => void
  ) => {
    if (setError) setError(null);
    if (setResponse) setResponse(null);

    try {
      const token = await getAccessToken();

      const options: RequestInit = {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      };

      if (body && method !== "GET") {
        options.body = JSON.stringify(body);
      }

      const res = await fetch(endpoint, options);
      const data = await res.json();

      if (!res.ok) {
        if (setError) setError(data.error || "Request failed");
      } else {
        if (setResponse) setResponse(data);

        // Auto-populate gameId and commitment from response
        if (data.data?.gameId) {
          setGameId(data.data.gameId);
        }
        if (data.data?.commitment) {
          setCommitment(data.data.commitment);
        }
      }
    } catch (err) {
      if (setError)
        setError(err instanceof Error ? err.message : "Unknown error");
    }
  };

  // Create Movement wallet for authenticated user
  const handleCreateMovementWallet = async () => {
    if (!authenticated || !user) {
      setFaucetError("Please authenticate with Privy first!");
      return;
    }

    try {
      setIsCreatingWallet(true);
      setFaucetError(null);
      
      // First, check if user already has an Aptos wallet
      const existingAptosWallet = user.linkedAccounts?.find(
        (account: any) => account.chainType === "aptos"
      ) as any;

      let address: string;
      
      if (existingAptosWallet?.address) {
        console.log("Found existing Aptos wallet:", existingAptosWallet.address);
        address = existingAptosWallet.address;
        setMovementAddress(address);
      } else {
        // Check if user has an Ethereum embedded wallet
        const existingEthWallet = user.linkedAccounts?.find(
          (account: any) => account.chainType === "ethereum" && account.walletClientType === "privy"
        ) as any;

        if (existingEthWallet) {
          throw new Error(
            "⚠️ You have an Ethereum wallet from the old configuration.\n\n" +
            "To create a Movement wallet, please:\n" +
            "1. Click 'Logout' button above\n" +
            "2. Open DevTools (Cmd+Option+I or F12)\n" +
            "3. Go to Application tab → Clear Local Storage & Cookies\n" +
            "4. Refresh the page and log in again\n" +
            "5. Then click 'Create Movement Wallet'\n\n" +
            "This only needs to be done once."
          );
        }

        // No conflicts, create new Aptos wallet
        const wallet = await createMovementWallet(user, createWallet);
        address = wallet.address;
        setMovementAddress(address);
      }
      
      // Refresh balance
      const balance = await getTokenBalance(TOKEN_METADATA_ADDRESS, address, CONTRACT_ADDRESS);
      setTokenBalance(formatBalance(balance));
    } catch (err) {
      setFaucetError(err instanceof Error ? err.message : "Failed to create Movement wallet");
    } finally {
      setIsCreatingWallet(false);
    }
  };

  // Request test tokens from faucet
  const handleFaucet = async () => {
    if (!movementAddress) {
      setFaucetError("Create a Movement wallet first!");
      return;
    }

    try {
      setIsFaucetLoading(true);
      setFaucetError(null);
      setFaucetResponse(null);

      // Get public key from user's Aptos wallet
      const publicKey = getAptosPublicKey(user);
      if (!publicKey) {
        throw new Error("Could not retrieve wallet public key");
      }

      // Build the faucet transaction payload
      const faucetTx = buildFaucetTransaction();

      // Sign and submit transaction with Privy
      const txHash = await signAndSubmitTransaction(
        faucetTx,
        movementAddress,
        publicKey,
        signRawHash
      );

      setFaucetResponse({
        success: true,
        message: "Faucet tokens received!",
        hash: txHash,
      });

      // Refresh balance
      const balance = await getTokenBalance(TOKEN_METADATA_ADDRESS, movementAddress, CONTRACT_ADDRESS);
      setTokenBalance(formatBalance(balance));
    } catch (err) {
      setFaucetError(err instanceof Error ? err.message : "Faucet request failed");
    } finally {
      setIsFaucetLoading(false);
    }
  };

  // Load Movement wallet address on authentication
  useEffect(() => {
    if (authenticated && user) {
      // First try to find an Aptos wallet directly
      const moveWallet = user.linkedAccounts?.find(
        (account: any) => account.chainType === "aptos"
      ) as any;

      if (moveWallet?.address) {
        setMovementAddress(moveWallet.address);
        // Load balance
        getTokenBalance(TOKEN_METADATA_ADDRESS, moveWallet.address, CONTRACT_ADDRESS)
          .then((balance) => {
            setTokenBalance(formatBalance(balance));
          })
          .catch(console.error);
      } else {
        // Fallback to looking in wallet address (for backwards compatibility)
        const address = getMovementWalletAddress(user);
        if (address) {
          setMovementAddress(address);
          getTokenBalance(TOKEN_METADATA_ADDRESS, address, CONTRACT_ADDRESS)
            .then((balance) => {
              setTokenBalance(formatBalance(balance));
            })
            .catch(console.error);
        }
      }
    }
  }, [authenticated, user]);

  const handleCreateOnChain = async () => {
    if (!movementAddress) {
      setCreateError("Create a Movement wallet first!");
      return;
    }

    if (!createResponse?.data?.gameId || !createResponse?.data?.commitment) {
      setCreateError("Create game in backend first to get gameId and commitment!");
      return;
    }

    try {
      setCreateError(null);
      setIsSendingTx(true);

      const { gameId, commitment } = createResponse.data;
      
      // Get public key from user's Aptos wallet
      const publicKey = getAptosPublicKey(user);
      if (!publicKey) {
        throw new Error("Could not retrieve wallet public key");
      }

      // Parse tilesArray for the transaction
      const tiles = parseTilesArray();

      // Build the create game transaction
      const createGameTx = buildCreateGameTransaction(
        gameId,
        commitment,
        playerSeed,
        tiles,
        betAmount
      );

      // Sign and submit transaction with Privy
      const txHash = await signAndSubmitTransaction(
        createGameTx,
        movementAddress,
        publicKey,
        signRawHash
      );

      setTxHash(txHash);
      alert(`✅ Game created on-chain! TX: ${txHash}\nNow you can play rounds or cashout.`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Transaction failed");
    } finally {
      setIsSendingTx(false);
    }
  };

  const handleCashoutOnChain = async () => {
    if (!movementAddress) {
      setCashoutError("Create a Movement wallet first!");
      return;
    }

    if (!gameId) {
      setCashoutError("Game ID is required!");
      return;
    }

    try {
      setIsCashingOut(true);
      setCashoutError(null);

      // First, call the backend cashout API to get the necessary data
      const token = await getAccessToken();
      const response = await fetch("/api/game/cashout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ gameId }),
      });

      const data = await response.json();
      if (!data.success || !data.data) {
        throw new Error(data.error || "Failed to get cashout data from backend");
      }

      const { serverSeed, merkleProofs, roundReached } = data.data;
      
      // Get public key from user's Aptos wallet
      const publicKey = getAptosPublicKey(user);
      if (!publicKey) {
        throw new Error("Could not retrieve wallet public key");
      }

      // Flatten the 2D merkleProofs array to 1D array of hex strings
      const flattenedProofs = merkleProofs.flat();

      // Build the cashout transaction with all required arguments
      const cashoutTx = buildCashoutTransaction(
        gameId,
        roundReached,
        serverSeed,
        flattenedProofs
      );

      // Sign and submit transaction with Privy
      const txHash = await signAndSubmitTransaction(
        cashoutTx,
        movementAddress,
        publicKey,
        signRawHash
      );

      setCashoutResponse({
        ...data,
        data: {
          ...data.data,
          cashoutTxHash: txHash,
        },
      });

      alert(
        `✅ Cashout tx submitted! TX: ${txHash}\nNow confirm it with the backend.`
      );
    } catch (err) {
      setCashoutError(
        err instanceof Error ? err.message : "Cashout transaction failed"
      );
    } finally {
      setIsCashingOut(false);
    }
  };

  const handleConfirmCashout = async () => {
    if (!cashoutResponse?.data?.cashoutTxHash) {
      alert("Submit cashout transaction on-chain first!");
      return;
    }

    try {
      const response = await fetch("/api/game/cashout/confirm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({
          gameId,
          txHash: cashoutResponse.data.cashoutTxHash,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to confirm cashout");
      }

      alert(
        `✅ Cashout confirmed!\nStatus: ${data.data.status}\nPayout: ${data.data.payout}`
      );

      // Clear cashout response after confirmation
      setCashoutResponse(null);
    } catch (err) {
      setCashoutError(
        err instanceof Error ? err.message : "Cashout confirmation failed"
      );
    }
  };

  const parseTilesArray = () => {
    return tilesArray.split(",").map((n) => parseInt(n.trim()));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto pb-8">
        <h1 className="text-4xl font-bold mb-8 text-gray-900">
          🎮 TrustMeBro API Test Suite
        </h1>

        {/* Authentication Section */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">
            🔐 Authentication
          </h2>

          {!authenticated ? (
            <button
              onClick={login}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium"
            >
              Connect with Privy
            </button>
          ) : (
            <div>
              <p className="text-green-600 font-semibold mb-2">
                ✅ Authenticated
              </p>
              <p className="text-sm text-gray-800 mb-2 font-mono">
                <span className="font-semibold">User ID:</span> {user?.id}
              </p>
              <p className="text-sm text-gray-800 mb-4 font-mono">
                <span className="font-semibold">Wallet:</span>{" "}
                {user?.wallet?.address || "No wallet linked"}
              </p>
              <button
                onClick={logout}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 font-medium"
              >
                Logout
              </button>
            </div>
          )}
        </div>

        {authenticated && (
          <>
            {/* Movement Wallet Setup */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                💰 Movement Wallet Setup
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Before playing: 1) Create Movement wallet, then 2) Get test tokens from faucet
              </p>
              
              {/* Wallet Info */}
              {movementAddress && (
                <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
                  <p className="text-xs font-semibold text-blue-900 mb-1">Movement Wallet:</p>
                  <p className="text-xs text-blue-800 font-mono break-all">{movementAddress}</p>
                  <p className="text-xs font-semibold text-blue-900 mt-2 mb-1">Token Balance:</p>
                  <p className="text-xs text-blue-800 font-mono">{tokenBalance} CUP</p>
                </div>
              )}
              
              <div className="flex gap-4">
                {!movementAddress ? (
                  <button
                    onClick={handleCreateMovementWallet}
                    disabled={isCreatingWallet || !authenticated}
                    className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:bg-gray-400 font-medium flex-1"
                  >
                    {isCreatingWallet ? "⏳ Creating..." : "1️⃣ Create Movement Wallet"}
                  </button>
                ) : (
                  <button
                    onClick={handleFaucet}
                    disabled={isFaucetLoading || !movementAddress}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium flex-1"
                  >
                    {isFaucetLoading ? "⏳ Getting tokens..." : "2️⃣ Get Test Tokens"}
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                ℹ️ Create a Movement wallet to interact with the game. Use the faucet to get test tokens.
              </p>

              {/* Inline Responses */}
              {faucetError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-4">
                  <p className="text-sm text-red-900 font-semibold whitespace-pre-line">
                    {faucetError}
                  </p>
                </div>
              )}
              {faucetResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold">
                    ✅ {faucetResponse.message}
                  </p>
                  {faucetResponse.hash && (
                    <a
                      href={getExplorerUrl(faucetResponse.hash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:text-blue-800 underline"
                    >
                      View on Movement Explorer →
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Contract Limits */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                💎 Contract Limits
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">GET /api/contract/limits</span>
              </p>
              <button
                onClick={() =>
                  callAPI<ContractLimitsResponse>(
                    "/api/contract/limits",
                    "GET",
                    undefined,
                    setContractLimits,
                    setStatsError
                  )
                }
                className="bg-cyan-600 text-white px-4 py-2 rounded hover:bg-cyan-700 font-medium"
              >
                Get Current Limits
              </button>

              {contractLimits?.data && (
                <div className="mt-4 bg-cyan-50 border border-cyan-200 rounded p-3">
                  <p className="text-sm text-cyan-900 font-semibold mb-2">
                    📊 Contract Status:
                  </p>
                  <div className="text-xs text-cyan-800 space-y-1 font-mono">
                    <p>
                      🏦 House Pool:{" "}
                      <span className="font-bold">
                        {contractLimits.data.housePoolUSDC} USDC
                      </span>
                    </p>
                    <p>
                      📈 Max Bet:{" "}
                      <span className="font-bold">
                        {contractLimits.data.maxBetUSDC} USDC
                      </span>{" "}
                      (1% of pool)
                    </p>
                    <p>
                      💰 Max Win:{" "}
                      <span className="font-bold">
                        {contractLimits.data.maxWinUSDC} USDC
                      </span>{" "}
                      (5% of pool)
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Get or Create User */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                👤 Get or Create User
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint: <span className="font-semibold">GET /api/user</span>
              </p>
              <p className="text-sm text-gray-600 mb-4">
                Get comprehensive user information including all games,
                statistics, and financial data
              </p>
              <button
                onClick={() =>
                  callAPI(
                    "/api/user",
                    "GET",
                    undefined,
                    setUserResponse,
                    setUserError
                  )
                }
                className="bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 font-medium"
              >
                Get or Create User
              </button>

              {/* Inline Responses */}
              {userError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {userError}
                  </p>
                </div>
              )}
              {userResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-3">
                    ✅ User Info:
                  </p>

                  {/* Summary Stats */}
                  {userResponse.data && (
                    <div className="mb-4 space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-blue-50 p-2 rounded">
                          <span className="font-semibold text-blue-900">
                            Games Played:
                          </span>{" "}
                          <span className="text-blue-700">
                            {userResponse.data.totalGamesPlayed || 0}
                          </span>
                        </div>
                        <div className="bg-green-50 p-2 rounded">
                          <span className="font-semibold text-green-900">
                            Games Won:
                          </span>{" "}
                          <span className="text-green-700">
                            {userResponse.data.totalWon || 0}
                          </span>
                        </div>
                        <div className="bg-red-50 p-2 rounded">
                          <span className="font-semibold text-red-900">
                            Games Lost:
                          </span>{" "}
                          <span className="text-red-700">
                            {userResponse.data.totalLost || 0}
                          </span>
                        </div>
                        <div className="bg-purple-50 p-2 rounded">
                          <span className="font-semibold text-purple-900">
                            Win Rate:
                          </span>{" "}
                          <span className="text-purple-700">
                            {userResponse.data.winRate?.toFixed(2) || "0.00"}%
                          </span>
                        </div>
                        <div className="bg-yellow-50 p-2 rounded">
                          <span className="font-semibold text-yellow-900">
                            Total Bet:
                          </span>{" "}
                          <span className="text-yellow-700">
                            {(
                              BigInt(userResponse.data.totalAmountBet || "0") /
                              BigInt(1000000)
                            ).toString()}{" "}
                            USDC
                          </span>
                        </div>
                        <div className="bg-indigo-50 p-2 rounded">
                          <span className="font-semibold text-indigo-900">
                            Net Change:
                          </span>{" "}
                          <span
                            className={`text-indigo-700 ${
                              BigInt(userResponse.data.netChange || "0") >= 0
                                ? "text-green-700"
                                : "text-red-700"
                            }`}
                          >
                            {(
                              BigInt(userResponse.data.netChange || "0") /
                              BigInt(1000000)
                            ).toString()}{" "}
                            USDC
                          </span>
                        </div>
                      </div>

                      {userResponse.data.activeGame && (
                        <div className="bg-blue-100 border border-blue-300 rounded p-2 mt-2">
                          <p className="text-xs font-semibold text-blue-900 mb-1">
                            🎮 Active Game:
                          </p>
                          <p className="text-xs text-blue-800 font-mono break-all">
                            GameID: {userResponse.data.activeGame.gameId}
                          </p>
                          <p className="text-xs text-blue-800">
                            Status: {userResponse.data.activeGame.status} |
                            Round: {userResponse.data.activeGame.currentRound}
                          </p>
                        </div>
                      )}

                      {userResponse.data.recentGames &&
                        userResponse.data.recentGames.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-semibold text-gray-700 mb-1">
                              Recent Games (
                              {userResponse.data.recentGames.length}):
                            </p>
                            <div className="text-xs text-gray-600 space-y-1 max-h-32 overflow-y-auto">
                              {userResponse.data.recentGames
                                .slice(0, 5)
                                .map((game, idx: number) => (
                                  <div
                                    key={idx}
                                    className="bg-gray-50 p-1 rounded"
                                  >
                                    {game.gameId.slice(0, 10)}... |{" "}
                                    {game.status} | Round {game.currentRound}
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Full JSON (collapsible) */}
                  <details className="mt-2">
                    <summary className="text-xs text-gray-600 cursor-pointer hover:text-gray-800 font-semibold">
                      Show Full JSON Response
                    </summary>
                    <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto max-h-96 mt-2">
                      {JSON.stringify(userResponse.data, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </div>

            {/* User Stats */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                📊 User Stats
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">GET /api/user/stats</span>
              </p>
              <button
                onClick={() =>
                  callAPI(
                    "/api/user/stats",
                    "GET",
                    undefined,
                    setStatsResponse,
                    setStatsError
                  )
                }
                className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 font-medium"
              >
                Get My Stats
              </button>

              {/* Inline Responses */}
              {statsError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {statsError}
                  </p>
                </div>
              )}
              {statsResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Your Stats:
                  </p>
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto">
                    {JSON.stringify(statsResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Active Game */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                🎮 Active Game
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">GET /api/game/active</span>
              </p>
              <p className="text-sm text-gray-600 mb-4">
                Get your current active game (resumes within 24 hours if you
                lost internet)
              </p>

              <button
                onClick={() =>
                  callAPI(
                    "/api/game/active",
                    "GET",
                    undefined,
                    setActiveGameResponse,
                    setActiveGameError
                  )
                }
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 font-medium w-full"
              >
                Get Current Active Game
              </button>

              {/* Inline Responses */}
              {activeGameError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {activeGameError}
                  </p>
                </div>
              )}
              {activeGameResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Active Game Found:
                  </p>
                  {activeGameResponse.data?.gameId && (
                    <div className="mb-2">
                      <button
                        onClick={() =>
                          setGameId(activeGameResponse.data?.gameId || "")
                        }
                        className="text-xs text-blue-600 hover:text-blue-800 underline"
                      >
                        Use this Game ID
                      </button>
                    </div>
                  )}
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto">
                    {JSON.stringify(activeGameResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Leaderboard */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                🏆 Leaderboard
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">
                  GET /api/leaderboard?sortBy=...&limit=...
                </span>
              </p>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Sort By
                  </label>
                  <select
                    value={leaderboardSortBy}
                    onChange={(e) => setLeaderboardSortBy(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900"
                  >
                    <option value="highestPayout">Highest Payout</option>
                    <option value="mostWins">Most Wins</option>
                    <option value="winRate">Win Rate</option>
                    <option value="highestRound">Highest Round</option>
                    <option value="mostLosses">Most Losses</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Limit (max 100)
                  </label>
                  <input
                    type="number"
                    value={leaderboardLimit}
                    onChange={(e) => setLeaderboardLimit(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900"
                    placeholder="10"
                    min="1"
                    max="100"
                  />
                </div>
              </div>

              <button
                onClick={async () => {
                  setLeaderboardError(null);
                  setLeaderboardResponse(null);

                  try {
                    const params = new URLSearchParams({
                      sortBy: leaderboardSortBy,
                      limit: leaderboardLimit,
                    });

                    const res = await fetch(
                      `/api/leaderboard?${params.toString()}`,
                      {
                        method: "GET",
                        headers: {
                          "Content-Type": "application/json",
                        },
                      }
                    );

                    const data = await res.json();

                    if (!res.ok) {
                      setLeaderboardError(data.error || "Request failed");
                    } else {
                      setLeaderboardResponse(data);
                    }
                  } catch (err) {
                    setLeaderboardError(
                      err instanceof Error ? err.message : "Unknown error"
                    );
                  }
                }}
                className="bg-orange-600 text-white px-6 py-2 rounded-lg hover:bg-orange-700 font-medium"
              >
                Get Leaderboard
              </button>

              {/* Inline Responses */}
              {leaderboardError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {leaderboardError}
                  </p>
                </div>
              )}
              {leaderboardResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Leaderboard ({leaderboardResponse.data?.sortBy}):
                  </p>
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto max-h-96">
                    {JSON.stringify(leaderboardResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Start Game */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                🎲 1. Start Game
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">POST /api/game/start</span>
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
                <p className="text-xs text-blue-900 font-semibold mb-1">
                  ℹ️ Note:
                </p>
                <p className="text-xs text-blue-800">
                  If you have an active game (pending or active status, not
                  expired), this will return your existing game instead of
                  creating a new one. At most one active game per user.
                </p>
              </div>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Player Seed (0x...)
                  </label>
                  <input
                    type="text"
                    value={playerSeed}
                    onChange={(e) => setPlayerSeed(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                    placeholder="0x..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Tiles Array (comma separated - 20 rounds max)
                  </label>
                  <textarea
                    value={tilesArray}
                    onChange={(e) => setTilesArray(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                    placeholder="3,3,3,3,3,4,4,4,4,4,5,5,5,5,5,2,2,2,2,2"
                    rows={2}
                  />
                  <div className="flex justify-between items-center mt-1">
                    <p className="text-xs text-gray-600 font-medium">
                      Each number must be 2-5. Current:{" "}
                      {tilesArray.split(",").length} rounds
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setTilesArray("3,4,3,2,3,4,5,4,4,4,5,5,5,5,5,2,2,2,2,2")
                      }
                      className="text-xs text-blue-600 hover:text-blue-700 font-semibold"
                    >
                      Reset to 20
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Bet Amount (USDC wei)
                  </label>
                  <input
                    type="text"
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900"
                    placeholder="10000000"
                  />
                  <p className="text-xs text-gray-600 mt-1 font-medium">
                    10000000 = 10 USDC (6 decimals)
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() =>
                    callAPI(
                      "/api/game/start",
                      "POST",
                      {
                        playerSeed,
                        tilesArray: parseTilesArray(),
                        betAmount,
                      },
                      setCreateResponse,
                      setCreateError
                    )
                  }
                  className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 font-medium"
                >
                  1️⃣ Create Game (Backend)
                </button>

                {createResponse?.data?.transactionData && (
                  <button
                    onClick={handleCreateOnChain}
                    disabled={isSendingTx}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium"
                  >
                    {isSendingTx
                      ? "⏳ Sending transaction..."
                      : "2️⃣ Submit On-Chain TX"}
                  </button>
                )}
              </div>

              {gameId && commitment && (
                <div className="mt-4 bg-blue-50 border border-blue-200 rounded p-3">
                  <p className="text-sm text-blue-900 font-semibold mb-1">
                    ✅ Backend game created!
                  </p>
                  <p className="text-xs text-blue-800 font-mono break-all">
                    GameID: {gameId}
                  </p>
                  <p className="text-xs text-blue-800 font-mono break-all">
                    Commitment: {commitment}
                  </p>
                </div>
              )}

              {txHash && (
                <div className="mt-4 bg-green-50 border border-green-200 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-1">
                    ✅ Transaction sent!
                  </p>
                  <p className="text-xs text-green-800 font-mono break-all">
                    TX Hash: {txHash}
                  </p>
                  <a
                    href={`https://sepolia.basescan.org/tx/${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:text-blue-800 underline"
                  >
                    View on BaseScan →
                  </a>
                </div>
              )}

              {/* Inline Errors for Create */}
              {createError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {createError}
                  </p>
                </div>
              )}
              {createResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Game Created!
                  </p>
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto">
                    {JSON.stringify(createResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Confirm Game */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                ✅ 3. Confirm Game
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">POST /api/game/confirm</span>
              </p>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Game ID
                  </label>
                  <input
                    type="text"
                    value={gameId}
                    onChange={(e) => setGameId(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm bg-gray-50"
                    placeholder="0x..."
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Transaction Hash
                  </label>
                  <input
                    type="text"
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                    placeholder="Auto-filled after on-chain TX"
                  />
                </div>
              </div>

              <button
                onClick={() =>
                  callAPI(
                    "/api/game/confirm",
                    "POST",
                    {
                      gameId,
                      txHash,
                    },
                    setConfirmResponse,
                    setConfirmError
                  )
                }
                disabled={!gameId || !txHash}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium"
              >
                3️⃣ Verify & Activate Game
              </button>

              {/* Inline Responses */}
              {confirmError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {confirmError}
                  </p>
                </div>
              )}
              {confirmResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold">
                    ✅ Game Verified & Active!
                  </p>
                  <p className="text-xs text-green-800 mt-1">
                    You can now play rounds
                  </p>
                </div>
              )}
            </div>

            {/* Get Game State */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                📋 Get Game State
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">GET /api/game/[gameId]</span>
              </p>

              <div className="mb-4">
                <label className="block text-sm font-semibold mb-1 text-gray-900">
                  Game ID
                </label>
                <input
                  type="text"
                  value={gameId}
                  onChange={(e) => setGameId(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                  placeholder="0x..."
                />
              </div>

              <button
                onClick={() =>
                  callAPI(
                    `/api/game/${gameId}`,
                    "GET",
                    undefined,
                    setGameStateResponse,
                    setGameStateError
                  )
                }
                disabled={!gameId}
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 font-medium"
              >
                Get Game State
              </button>

              {/* Inline Responses */}
              {gameStateError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {gameStateError}
                  </p>
                </div>
              )}
              {gameStateResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Game State:
                  </p>
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto">
                    {JSON.stringify(gameStateResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Play Round */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                🎯 4. Play Round
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoint:{" "}
                <span className="font-semibold">POST /api/game/play-round</span>
              </p>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Game ID
                  </label>
                  <input
                    type="text"
                    value={gameId}
                    onChange={(e) => setGameId(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                    placeholder="0x..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Round Index
                  </label>
                  <input
                    type="number"
                    value={roundIndex}
                    onChange={(e) => setRoundIndex(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Tile Choice (0 to nTiles-1)
                  </label>
                  <input
                    type="number"
                    value={tileChoice}
                    onChange={(e) => setTileChoice(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900"
                    placeholder="0"
                  />
                </div>
              </div>

              <button
                onClick={() =>
                  callAPI(
                    "/api/game/play-round",
                    "POST",
                    {
                      gameId,
                      roundIndex: parseInt(roundIndex),
                      tileChoice: parseInt(tileChoice),
                    },
                    setPlayResponse,
                    setPlayError
                  )
                }
                className="bg-yellow-600 text-white px-6 py-2 rounded-lg hover:bg-yellow-700 font-medium"
              >
                Play Round
              </button>

              {/* Inline Responses */}
              {playError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {playError}
                  </p>
                </div>
              )}
              {playResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    {playResponse.data?.survived
                      ? "✅ Survived!"
                      : "💀 Hit Death Tile!"}
                  </p>
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto">
                    {JSON.stringify(playResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Cashout */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6 border border-gray-200">
              <h2 className="text-2xl font-semibold mb-4 text-gray-900">
                💰 5. Cashout
              </h2>
              <p className="text-xs text-gray-500 mb-2 font-mono">
                Endpoints:{" "}
                <span className="font-semibold">POST /api/game/cashout</span>{" "}
                (Generate) |{" "}
                <span className="font-semibold">
                  POST /api/game/cashout/confirm
                </span>{" "}
                (Confirm)
              </p>

              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-semibold mb-1 text-gray-900">
                    Game ID
                  </label>
                  <input
                    type="text"
                    value={gameId}
                    onChange={(e) => setGameId(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-gray-900 font-mono text-sm"
                    placeholder="0x..."
                  />
                </div>

                <div className="bg-yellow-50 border border-yellow-300 rounded p-3">
                  <p className="text-xs text-yellow-900 font-semibold mb-2">
                    ℹ️ Cashout Flow (3 steps):
                  </p>
                  <ol className="text-xs text-yellow-900 ml-4 list-decimal space-y-1">
                    <li>Generate Cashout Data (backend gives you proofs)</li>
                    <li>Submit TX On-Chain (send transaction to blockchain)</li>
                    <li>Confirm Cashout (tell backend tx was successful)</li>
                  </ol>
                </div>
              </div>

              <div className="flex gap-3 flex-wrap">
                <button
                  onClick={() =>
                    callAPI(
                      "/api/game/cashout",
                      "POST",
                      {
                        gameId,
                      },
                      setCashoutResponse,
                      setCashoutError
                    )
                  }
                  className="bg-green-700 text-white px-6 py-2 rounded-lg hover:bg-green-800 font-medium"
                >
                  1️⃣ Generate Cashout Data
                </button>

                {cashoutResponse && !cashoutResponse.data?.cashoutTxHash && (
                  <button
                    onClick={handleCashoutOnChain}
                    disabled={isCashingOut}
                    className="bg-blue-700 text-white px-6 py-2 rounded-lg hover:bg-blue-800 font-medium disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {isCashingOut ? "Submitting..." : "2️⃣ Submit TX On-Chain"}
                  </button>
                )}

                {cashoutResponse?.data?.cashoutTxHash && (
                  <button
                    onClick={handleConfirmCashout}
                    className="bg-purple-700 text-white px-6 py-2 rounded-lg hover:bg-purple-800 font-medium"
                  >
                    3️⃣ Confirm Cashout
                  </button>
                )}
              </div>

              {/* Inline Responses */}
              {cashoutError && (
                <div className="mt-4 bg-red-50 border border-red-300 rounded p-3">
                  <p className="text-sm text-red-900 font-semibold">
                    ❌ {cashoutError}
                  </p>
                </div>
              )}
              {cashoutResponse && (
                <div className="mt-4 bg-green-50 border border-green-300 rounded p-3">
                  <p className="text-sm text-green-900 font-semibold mb-2">
                    ✅ Cashout Data:
                  </p>
                  {cashoutResponse.data?.cashoutTxHash && (
                    <div className="mb-2 p-2 bg-blue-100 rounded">
                      <p className="text-xs text-blue-900 font-semibold">
                        TX Hash: {cashoutResponse.data.cashoutTxHash}
                      </p>
                      <p className="text-xs text-blue-700">
                        ⚠️ Click &quot;Confirm Cashout&quot; to complete
                      </p>
                    </div>
                  )}
                  <pre className="text-xs bg-gray-900 text-green-400 p-2 rounded font-mono overflow-auto max-h-60">
                    {JSON.stringify(cashoutResponse.data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </>
        )}

        {/* Contract Info */}
        <div className="bg-blue-100 border-2 border-blue-300 rounded-lg p-6 mt-6">
          <h3 className="font-bold text-blue-900 mb-3 text-lg">
            📝 Movement Testnet Contract Addresses
          </h3>
          <p className="text-sm text-blue-900 font-mono mb-2 font-semibold">
            <span className="text-blue-700">TrustMeBro:</span>{" "}
            0xc6afBFF9f774c29815C5b2aF634Da4c3A98Aad8b
          </p>
          <p className="text-sm text-blue-900 font-mono font-semibold">
            <span className="text-blue-700">MockUSDC:</span>{" "}
            0xB0D01ff13f7D44503df45c93134AC7504cD424D6
          </p>
        </div>
      </div>
    </div>
  );
}