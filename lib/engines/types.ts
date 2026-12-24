// Cada envío es una foto completa: el HUD oculta la casilla del campo que falta.
export interface EngineStats {
  score: number;
  lives?: number;
  level?: number;
}

export interface EngineCallbacks {
  onStats(stats: EngineStats): void; // cada cambio de puntuación, vidas o nivel
  onGameOver(finalScore: number): void; // última vida perdida
  onPauseToggle(): void; // teclas P o Escape
}

export interface GameEngine {
  pause(): void;
  resume(): void;
  end(): void; // detiene el loop sin disparar onGameOver (lo usa el botón FIN)
  destroy(): void; // cancela requestAnimationFrame y quita los listeners
}

export type CreateEngine = (
  canvas: HTMLCanvasElement,
  callbacks: EngineCallbacks,
) => GameEngine;
