"use client";
import { useState, useEffect } from "react";

import { LandingPage } from "@/src/components/landing/LandingPage";
import { CupsGame } from "@/src/components/game/CupsGame";
import { RealMoneyCupsGame } from "@/src/components/game/RealMoneyCupsGame";
import { GameOverlay } from "@/src/components/game/GameOverlay";
import { RealMoneyGameUI } from "@/src/components/game/RealMoneyGameUI";
import { RealMoneyGameOverModal } from "@/src/components/game/RealMoneyGameOverModal";
import { CashoutSuccessModal } from "@/src/components/game/CashoutSuccessModal";
import { ConnectButton } from "@/src/components/web3/ConnectButton";
import { useRealMoneyGame } from "@/src/hooks/useRealMoneyGame";
import { useGameState } from "@/src/hooks/useGameState";


type ViewState = "landing" | "demoGame" | "realMoneyGame";

export default function Home() {
  const [viewState, setViewState] = useState<ViewState>("landing");

  // Real money game state
  const isRealMoneyActive = useRealMoneyGame((s) => s.isActive);
  const currentRound = useRealMoneyGame((s) => s.currentRound);
  const totalRounds = useRealMoneyGame((s) => s.totalRounds);
  const currentMultiplier = useRealMoneyGame((s) => s.currentMultiplier);
  const currentPayout = useRealMoneyGame((s) => s.currentPayout);
  const nextMultiplier = useRealMoneyGame((s) => s.nextMultiplier);
  const nextPayout = useRealMoneyGame((s) => s.nextPayout);
  const betAmount = useRealMoneyGame((s) => s.betAmount);
  const cashOut = useRealMoneyGame((s) => s.cashOut);
  const isLoading = useRealMoneyGame((s) => s.isLoading);
  const showGameOverModal = useRealMoneyGame((s) => s.showGameOverModal);
  const showCashoutModal = useRealMoneyGame((s) => s.showCashoutModal);
  const won = useRealMoneyGame((s) => s.won);
  const cashoutTxHash = useRealMoneyGame((s) => s.cashoutTxHash);
  const closeGameOverModal = useRealMoneyGame((s) => s.closeGameOverModal);
  const closeCashoutModal = useRealMoneyGame((s) => s.closeCashoutModal);
  const resetRealMoneyGame = useRealMoneyGame((s) => s.resetGame);

  const { resetGame: resetDemoGame } = useGameState();

  // Sync viewState with real money game state
  useEffect(() => {
    if (isRealMoneyActive) {
      setViewState("realMoneyGame");
    }
  }, [isRealMoneyActive]);

  const handlePlayDemo = () => {
    setViewState("demoGame");
  };

  const handleStartRealMoneyGame = () => {
    setViewState("realMoneyGame");
  };

  const handlePlayAgain = () => {
    closeGameOverModal();
    closeCashoutModal();
    resetRealMoneyGame();
    resetDemoGame();
    setViewState("landing");
  };

  // Show landing page
  if (viewState === "landing") {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050510]">
        <LandingPage
          onPlayDemo={handlePlayDemo}
          onStartRealMoneyGame={handleStartRealMoneyGame}
        />

        {/* Wallet Connect Button */}
        <div className="fixed top-5 right-5 z-20 pointer-events-auto">
          <ConnectButton />
        </div>
      </main>
    );
  }

  // Show demo game
  if (viewState === "demoGame") {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#050510]">
        <CupsGame />
        <GameOverlay />

        {/* Back button */}
        <button
          onClick={() => setViewState("landing")}
          className="fixed top-5 left-5 z-20 px-4 py-2 bg-gray-800/80 text-white rounded-lg hover:bg-gray-700/80 transition-colors pointer-events-auto"
        >
          ← Back
        </button>

        {/* Wallet Connect Button */}
        <div className="fixed top-5 right-5 z-20 pointer-events-auto">
          <ConnectButton />
        </div>
      </main>
    );
  }

  // Show real money game
  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* New consolidated game UI with bar background */}
      <RealMoneyGameUI />
      
      {/* Game component (cups, ball, etc) */}
      <RealMoneyCupsGame />

      {/* Game Over Modal */}
      <RealMoneyGameOverModal
        isOpen={showGameOverModal}
        won={won}
        currentRound={currentRound}
        totalRounds={totalRounds}
        betAmount={betAmount}
        finalPayout={currentPayout}
        onPlayAgain={handlePlayAgain}
        onClose={closeGameOverModal}
      />

      {/* Cashout Success Modal */}
      <CashoutSuccessModal
        isOpen={showCashoutModal}
        txHash={cashoutTxHash || ""}
        payout={currentPayout}
        betAmount={betAmount}
        roundsCompleted={currentRound}
        onClose={closeCashoutModal}
        onPlayAgain={handlePlayAgain}
      />

      {/* Back button */}
      <button
        onClick={() => setViewState("landing")}
        className="fixed top-5 left-5 z-20 px-4 py-2 bg-gray-800/80 text-white rounded-lg hover:bg-gray-700/80 transition-colors pointer-events-auto"
      >
        ← Back
      </button>

      {/* Wallet Connect Button */}
      <div className="fixed top-5 right-5 z-20 pointer-events-auto">
        <ConnectButton />
      </div>
    </main>
  );
}
