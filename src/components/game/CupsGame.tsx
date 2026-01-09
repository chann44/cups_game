"use client";

import { useState, useCallback, useEffect } from "react";
import { useGameState } from "@/src/hooks/useGameState";
import styles from "./CupsGame.module.css";

interface CupPosition {
    left: number; // px from left of wrapper
    bottom: number; // px from bottom of wrapper
    scale: number;
}

// Wrapper dimensions (fixed size)
const WRAPPER_WIDTH = 600;
const WRAPPER_HEIGHT = 400;

// Cup layouts for each round - positions in px relative to wrapper (600px wide)
// X spacing: 250, 300, 350 (50px from center)
// Y spacing: 140px between rows (3->2), 60px between rows (2->1)
const ROUND_LAYOUTS: CupPosition[][] = [
    // Round 1: 6 cups (3-2-1 triangle)
    [
        { left: 210, bottom: 240, scale: 1.0 },
        { left: 300, bottom: 240, scale: 1.0 },
        { left: 390, bottom: 240, scale: 1.0 },
        { left: 255, bottom: 180, scale: 1.0 },
        { left: 345, bottom: 180, scale: 1.0 },
        { left: 300, bottom: 120, scale: 1.0 },
    ],
    // Round 2: 5 cups (3-2 triangle)
    [
        { left: 210, bottom: 240, scale: 1.0 },
        { left: 300, bottom: 240, scale: 1.0 },
        { left: 390, bottom: 240, scale: 1.0 },
        { left: 255, bottom: 180, scale: 1.0 },
        { left: 345, bottom: 180, scale: 1.0 },
    ],
    // Round 3: 4 cups (diamond)
    [
        { left: 300, bottom: 240, scale: 1.0 },
        { left: 255, bottom: 180, scale: 1.0 },
        { left: 345, bottom: 180, scale: 1.0 },
        { left: 300, bottom: 120, scale: 1.0 },
    ],
    // Round 4: 3 cups (2-1 triangle)
    [
        { left: 255, bottom: 240, scale: 1.0 },
        { left: 345, bottom: 240, scale: 1.0 },
        { left: 300, bottom: 180, scale: 1.0 },
    ],
];

const TOTAL_ROUNDS = 4;

export function CupsGame() {
    const { isPlaying, handleWin, handleLoss, setMultiplier, setDeathCup, isDeathCup, cupsHit } = useGameState();
    const [currentRound, setCurrentRound] = useState(0);
    const [deathCupIndex, setDeathCupIndex] = useState<number>(-1);
    const [hoveredCup, setHoveredCup] = useState<number>(-1);
    const [ballXPosition, setBallXPosition] = useState<number>(WRAPPER_WIDTH / 2); // Center
    const [ballState, setBallState] = useState<{
        visible: boolean;
        targetCup: number;
        animating: boolean;
    }>({ visible: false, targetCup: -1, animating: false });
    const [revealDeath, setRevealDeath] = useState(false);

    // Get current round's cup positions
    const cupPositions = ROUND_LAYOUTS[currentRound] || ROUND_LAYOUTS[0];
    const cupCount = cupPositions.length;

    // Initialize/reset for each round
    useEffect(() => {
        if (isPlaying) {
            // Randomize death cup for current round
            const randomDeathCup = Math.floor(Math.random() * cupCount);
            setDeathCupIndex(randomDeathCup);
            setRevealDeath(false);
            // Reset ball to starting position
            setBallState({ visible: false, targetCup: -1, animating: false });
            setBallXPosition(WRAPPER_WIDTH / 2);
            setHoveredCup(-1);
            // Set multiplier based on cup count
            setMultiplier(cupCount, cupCount);
        }
    }, [isPlaying, currentRound, cupCount, setMultiplier]);

    // Update ball X position when hovering over a cup
    const handleCupHover = useCallback((cupIndex: number) => {
        setHoveredCup(cupIndex);
        if (cupIndex !== -1 && !ballState.animating) {
            // Move ball X to match hovered cup's X position
            setBallXPosition(cupPositions[cupIndex].left);
        }
    }, [ballState.animating, cupPositions]);

    const handleCupClick = useCallback(
        (cupIndex: number) => {
            if (!isPlaying || ballState.animating || isDeathCup) return;

            // Lock the X position and start Y animation
            setBallXPosition(cupPositions[cupIndex].left);
            setBallState({ visible: true, targetCup: cupIndex, animating: true });

            // After animation completes, determine result
            setTimeout(() => {
                setBallState((prev) => ({ ...prev, animating: false }));

                if (cupIndex === deathCupIndex) {
                    // Play death sound
                    const deathSound = new Audio("/death-tile.mp3");
                    deathSound.play().catch(() => { }); // Ignore errors if audio blocked

                    // Hit the death cup - show death cup, set up reset callback
                    setRevealDeath(true);
                    setDeathCup(true, () => {
                        // This will be called when user clicks Play Again
                        setCurrentRound(0);
                        setRevealDeath(false);
                        handleLoss();
                    });
                } else {
                    // Play score sound
                    const scoreSound = new Audio("/score.mp3");
                    scoreSound.play().catch(() => { }); // Ignore errors if audio blocked

                    // Safe cup - advance to next round or win game
                    if (currentRound >= TOTAL_ROUNDS - 1) {
                        // Completed all 4 rounds - big win!
                        setCurrentRound(0);
                        handleWin();
                    } else {
                        // Advance to next round - auto continue
                        setCurrentRound((prev) => prev + 1);
                        setBallState({ visible: false, targetCup: -1, animating: false });
                        setBallXPosition(WRAPPER_WIDTH / 2);
                        setHoveredCup(-1);
                    }
                }
            }, 1000);
        },
        [isPlaying, ballState.animating, isDeathCup, deathCupIndex, currentRound, cupPositions, handleWin, handleLoss, setDeathCup]
    );

    // Ball starting bottom position (px from bottom of wrapper)
    const BALL_START_BOTTOM = -80;

    // Calculate ball position based on game state
    const getBallStyle = (): React.CSSProperties => {
        // When game is playing but ball hasn't been thrown yet, show at start position
        if (isPlaying && !ballState.visible) {
            return {
                opacity: 1,
                left: `${ballXPosition}px`,
                bottom: `${BALL_START_BOTTOM}px`,
                transform: "translate(-50%, 50%)",
            };
        }

        // Ball is animating to target (only Y changes) - only show while animating
        if (isPlaying && ballState.visible && ballState.animating && ballState.targetCup !== -1) {
            const targetPos = cupPositions[ballState.targetCup];
            return {
                opacity: 1,
                left: `${ballXPosition}px`,
                bottom: `${targetPos.bottom}px`,
                transform: "translate(-50%, 50%)",
            };
        }

        // Hidden state - game not playing or animation finished
        return { opacity: 0 };
    };

    return (
        <div className={styles.gameContainer}>
            {/* Round Indicator */}
            {isPlaying && (
                <div className={styles.roundIndicator}>
                    Round {currentRound + 1} / {TOTAL_ROUNDS}
                    <span className={styles.cupCount}>Score: {cupsHit}</span>
                </div>
            )}

            {/* Table */}
            <img src="/table.webp" alt="Table" className={styles.table} />

            {/* Cups Wrapper - fixed size container */}
            <div className={styles.cupsWrapper} style={{ width: WRAPPER_WIDTH, height: WRAPPER_HEIGHT }}>
                {/* Cups */}
                {cupPositions.map((pos: CupPosition, index: number) => {
                    const isHovered = hoveredCup === index;
                    const isDeath = index === deathCupIndex;
                    const showDeath = revealDeath && isDeath;

                    let imageSrc = "/cup_inactive.webp";
                    if (showDeath) {
                        imageSrc = "/cup_death.webp";
                    } else if (isHovered && isPlaying) {
                        imageSrc = "/cup.webp";
                    }

                    return (
                        <img
                            key={index}
                            src={imageSrc}
                            alt={`Cup ${index + 1}`}
                            className={`${styles.cup} ${isPlaying ? styles.cupClickable : ""} ${showDeath ? styles.deathCup : ""}`}
                            style={{
                                left: `${pos.left}px`,
                                bottom: `${pos.bottom}px`,
                                zIndex: Math.round(pos.scale * 20),
                                transform: `translate(-50%, 50%) scale(${isHovered && isPlaying ? pos.scale * 1.1 : pos.scale})`,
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
