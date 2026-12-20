"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { CreateEngine, EngineStats } from "@/lib/engines/types";

interface GameCanvasProps {
  createEngine: CreateEngine;
  title: string;
  onStats: (stats: EngineStats) => void;
  onGameOver: (finalScore: number) => void;
  onPauseToggle: () => void;
}

// Mounts one engine on a <canvas> and destroys it on unmount (or when Next
// hides the route with <Activity>). Remount with a new `key` to restart.
export function GameCanvas({
  createEngine,
  title,
  onStats,
  onGameOver,
  onPauseToggle,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Effect events always see the latest props, so the engine is never recreated for them.
  const handleStats = useEffectEvent((stats: EngineStats) => onStats(stats));
  const handleGameOver = useEffectEvent((finalScore: number) =>
    onGameOver(finalScore),
  );
  const handlePauseToggle = useEffectEvent(() => onPauseToggle());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createEngine(canvas, {
      onStats: (stats) => handleStats(stats),
      onGameOver: (finalScore) => handleGameOver(finalScore),
      onPauseToggle: () => handlePauseToggle(),
    });
    return () => engine.destroy();
  }, [createEngine]);

  // Logical size 800×600; CSS scales it to the 4:3 CRT screen.
  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={800}
      height={600}
      aria-label={`Partida de ${title}`}
    />
  );
}
