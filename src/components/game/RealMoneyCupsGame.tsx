/**
 * Real Money Cups Game Component
 * Integrates with backend for death tile validation and game progression
 */

"use client";

import { useState, useCallback, useEffect } from "react";
import { useRealMoneyGame } from "@/src/hooks/useRealMoneyGame";
import styles from "./CupsGame.module.css";

interface CupPosition {
  left: number;
  bottom: number;
  scale: number;
}

const WRAPPER_WIDTH = 600;
const WRAPPER_HEIGHT = 400;

// Generate cup positions dynamically based on cup count
function generateCupLayout(cupCount: number): CupPosition[] {
  const positions: CupPosition[] = [];
  
  if (cupCount === 2) {
    // 2 cups: side by side
    return [
      { left: 240, bottom: 200, scale: 1.0 },
      { left: 360, bottom: 200, scale: 1.0 },
    ];
  } else if (cupCount === 3) {
    // 3 cups: triangle
    return [
      { left: 255, bottom: 240, scale: 1.0 },
      { left: 345, bottom: 240, scale: 1.0 },
      { left: 300, bottom: 180, scale: 1.0 },
    ];
  } else if (cupCount === 4) {
    // 4 cups: diamond
    return [
      { left: 300, bottom: 260, scale: 1.0 },
      { left: 240, bottom: 200, scale: 1.0 },
      { left: 360, bottom: 200, scale: 1.0 },
      { left: 300, bottom: 140, scale: 1.0 },
    ];
  } else if (cupCount === 5) {
    // 5 cups: pentagon
    return [
      { left: 300, bottom: 280, scale: 1.0 },
      { left: 220, bottom: 220, scale: 1.0 },
      { left: 380, bottom: 220, scale: 1.0 },
      { left: 250, bottom: 150, scale: 1.0 },
      { left: 350, bottom: 150, scale: 1.0 },
    ];
  } else if (cupCount === 6) {
    // 6 cups: 3-2-1 triangle
    return [
      { left: 210, bottom: 260, scale: 1.0 },
      { left: 300, bottom: 260, scale: 1.0 },
      { left: 390, bottom: 260, scale: 1.0 },
      { left: 255, bottom: 190, scale: 1.0 },
      { left: 345, bottom: 190, scale: 1.0 },
      { left: 300, bottom: 120, scale: 1.0 },
    ];
  } else if (cupCount === 7) {
    // 7 cups: 3-2-2 layout
    return [
      { left: 210, bottom: 280, scale: 0.95 },
      { left: 300, bottom: 280, scale: 0.95 },
      { left: 390, bottom: 280, scale: 0.95 },
      { left: 255, bottom: 200, scale: 0.95 },
      { left: 345, bottom: 200, scale: 0.95 },
      { left: 255, bottom: 120, scale: 0.95 },
      { left: 345, bottom: 120, scale: 0.95 },
    ];
  }

  return positions;
}

export function RealMoneyCupsGame() {
  const {
    isActive,
    tilesInCurrentRound,
    isLoading,
    gameOver,
    won,
    submitMove,
  } = useRealMoneyGame();

  const [hoveredCup, setHoveredCup] = useState<number>(-1);
  const [ballXPosition, setBallXPosition] = useState<number>(WRAPPER_WIDTH / 2);
  const [ballState, setBallState] = useState<{
    visible: boolean;
    targetCup: number;
    animating: boolean;
  }>({ visible: false, targetCup: -1, animating: false });
  const [revealDeath, setRevealDeath] = useState(false);
  const [deathCupIndex, setDeathCupIndex] = useState(-1);

  // Get cup positions for current round
  const cupPositions = generateCupLayout(tilesInCurrentRound);

  // Reset ball when round changes
  useEffect(() => {
    if (isActive) {
      setBallState({ visible: false, targetCup: -1, animating: false });
      setBallXPosition(WRAPPER_WIDTH / 2);
      setHoveredCup(-1);
      setRevealDeath(false);
      setDeathCupIndex(-1);
    }
  }, [isActive, tilesInCurrentRound]);

  const handleCupHover = useCallback(
    (cupIndex: number) => {
      setHoveredCup(cupIndex);
      if (cupIndex !== -1 && !ballState.animating) {
        setBallXPosition(cupPositions[cupIndex].left);
      }
    },
    [ballState.animating, cupPositions]
  );

  const handleCupClick = useCallback(
    async (cupIndex: number) => {
      if (!isActive || ballState.animating || isLoading || gameOver) return;

      // Lock position and animate
      setBallXPosition(cupPositions[cupIndex].left);
      setBallState({ visible: true, targetCup: cupIndex, animating: true });

      // Submit move to backend
      await submitMove(
        cupIndex,
        () => {
          // Success callback - safe cup
          setTimeout(() => {
            const scoreSound = new Audio("/score.mp3");
            scoreSound.play().catch(() => {});

            setBallState({ visible: false, targetCup: -1, animating: false });
            setBallXPosition(WRAPPER_WIDTH / 2);
            setHoveredCup(-1);
          }, 1000);
        },
        () => {
          // Death callback - hit death cup
          // Set the death cup to the one that was clicked
          setDeathCupIndex(cupIndex);
          
          // Show death animation after ball reaches cup
          setTimeout(() => {
            const deathSound = new Audio("/death-tile.mp3");
            deathSound.play().catch(() => {});

            // Reveal the death cup
            setRevealDeath(true);
            setBallState((prev) => ({ ...prev, animating: false }));
            
            // Modal will show automatically via useRealMoneyGame hook
          }, 1000);
        }
      );
    },
    [isActive, ballState.animating, isLoading, gameOver, cupPositions, submitMove]
  );

  const BALL_START_BOTTOM = -80;

  const getBallStyle = (): React.CSSProperties => {
    if (isActive && !ballState.visible) {
      return {
        opacity: 1,
        left: `${ballXPosition}px`,
        bottom: `${BALL_START_BOTTOM}px`,
        transform: "translate(-50%, 50%)",
      };
    }

    if (isActive && ballState.visible && ballState.animating && ballState.targetCup !== -1) {
      const targetPos = cupPositions[ballState.targetCup];
      if (!targetPos) {
        return { opacity: 0 };
      }
      return {
        opacity: 1,
        left: `${ballXPosition}px`,
        bottom: `${targetPos.bottom}px`,
        transform: "translate(-50%, 50%)",
      };
    }

    return { opacity: 0 };
  };

  if (!isActive) {
    return null;
  }

  return (
    <div className={styles.gameContainer}>
      {/* Table */}
      <img src="/table.webp" alt="Table" className={styles.table} />

      {/* Cups Wrapper */}
      <div
        className={styles.cupsWrapper}
        style={{ width: WRAPPER_WIDTH, height: WRAPPER_HEIGHT }}
      >
        {/* Cups */}
        {cupPositions.map((pos: CupPosition, index: number) => {
          const isHovered = hoveredCup === index;
          const isDeath = index === deathCupIndex;
          const showDeath = revealDeath && isDeath;

          let imageSrc = "/cup_inactive.webp";
          if (showDeath) {
            imageSrc = "/cup_death.webp";
          } else if (isHovered && isActive) {
            imageSrc = "/cup.webp";
          }

          return (
            <img
              key={index}
              src={imageSrc}
              alt={`Cup ${index + 1}`}
              className={`${styles.cup} ${isActive ? styles.cupClickable : ""} ${
                showDeath ? styles.deathCup : ""
              }`}
              style={{
                left: `${pos.left}px`,
                bottom: `${pos.bottom}px`,
                zIndex: Math.round(pos.scale * 20),
                transform: `translate(-50%, 50%) scale(${
                  isHovered && isActive ? pos.scale * 1.1 : pos.scale
                })`,
                pointerEvents: isLoading ? "none" : "auto",
              }}
              onMouseEnter={() => handleCupHover(index)}
              onMouseLeave={() => handleCupHover(-1)}
              onClick={() => handleCupClick(index)}
            />
          );
        })}

        {/* Ball */}
        <div
          className={`${styles.ball} ${ballState.animating ? styles.ballAnimating : ""}`}
          style={getBallStyle()}
        />
      </div>
    </div>
  );
}
