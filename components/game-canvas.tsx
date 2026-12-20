"use client";

import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type {
  CreateEngine,
  EngineStats,
  GameEngine,
} from "@/lib/engines/types";

interface GameCanvasProps {
  createEngine: CreateEngine;
  title: string;
  paused: boolean;
  // Filled with the live engine so the parent can call end() (FIN button).
  engineRef: RefObject<GameEngine | null>;
  onStats: (stats: EngineStats) => void;
  onGameOver: (finalScore: number) => void;
  onPauseToggle: () => void;
}

// Mounts one engine on a <canvas> and destroys it on unmount (or when Next
// hides the route with <Activity>). Remount with a new `key` to restart.
export function GameCanvas({
  createEngine,
  title,
  paused,
  engineRef,
  onStats,
  onGameOver,
  onPauseToggle,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localEngineRef = useRef<GameEngine | null>(null);

  // Effect events always see the latest props, so the engine is never recreated for them.
  const handleStats = useEffectEvent((stats: EngineStats) => onStats(stats));
  const handleGameOver = useEffectEvent((finalScore: number) =>
    onGameOver(finalScore),
  );
  const handlePauseToggle = useEffectEvent(() => onPauseToggle());
  const setParentRef = useEffectEvent((engine: GameEngine | null) => {
    engineRef.current = engine;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createEngine(canvas, {
      onStats: (stats) => handleStats(stats),
      onGameOver: (finalScore) => handleGameOver(finalScore),
      onPauseToggle: () => handlePauseToggle(),
    });
    localEngineRef.current = engine;
    setParentRef(engine);
    return () => {
      engine.destroy();
      localEngineRef.current = null;
      setParentRef(null);
    };
  }, [createEngine]);

  // Declared after the creation effect, so the engine already exists here.
  useEffect(() => {
    const engine = localEngineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused]);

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
