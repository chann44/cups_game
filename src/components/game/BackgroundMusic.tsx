"use client";

import { useState, useEffect, useRef } from "react";
import { Volume2, VolumeX } from "lucide-react";

interface BackgroundMusicProps {
  isPlaying: boolean;
}

export function BackgroundMusic({ isPlaying }: BackgroundMusicProps) {
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Create audio element
    const audio = new Audio("/song.mp3");
    audio.loop = true;
    audio.volume = 0.3;
    audioRef.current = audio;

    return () => {
      // Cleanup
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!audioRef.current) return;

    if (isPlaying && !isMuted) {
      audioRef.current.play().catch(() => {
        // Browser may block autoplay, that's ok
        console.log("Audio autoplay blocked - user needs to interact first");
      });
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const toggleMute = () => {
    setIsMuted(!isMuted);
    // If unmuting and should be playing, try to resume
    if (isMuted && isPlaying && audioRef.current) {
      audioRef.current.play().catch(() => {});
    }
  };

  if (!isPlaying) return null;

  return (
    <button
      onClick={toggleMute}
      className="fixed bottom-4 left-4 z-50 bg-[#1a1a2e] border-2 border-neon-cyan rounded-full p-3 
                 hover:bg-[#16213e] transition-all duration-200 pointer-events-auto"
      style={{
        boxShadow: isMuted
          ? "0 0 10px rgba(255, 20, 147, 0.5)"
          : "0 0 15px rgba(0, 255, 255, 0.5)",
      }}
      title={isMuted ? "Unmute Music" : "Mute Music"}
    >
      {isMuted ? (
        <VolumeX className="w-6 h-6 text-neon-pink" />
      ) : (
        <Volume2 className="w-6 h-6 text-neon-cyan" />
      )}
    </button>
  );
}
