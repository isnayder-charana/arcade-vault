"use client";

import Link from "next/link";
import { type MouseEvent, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { GameCanvas } from "@/components/game-canvas";
import { useSession } from "@/components/session-provider";
import { ENGINES } from "@/lib/engines";
import type { EngineStats, GameEngine } from "@/lib/engines/types";
import type { Game } from "@/lib/games";

interface PlayState {
  score: number;
  lives: number;
  level: number;
  paused: boolean;
  over: boolean;
  saved: boolean;
  run: number; // bumped on restart: remounts the real game's canvas
}

type PlayAction =
  | { type: "tick"; points: number }
  | { type: "stats"; stats: EngineStats }
  | { type: "togglePause" }
  | { type: "end" }
  | { type: "saved" }
  | { type: "restart" };

const INITIAL: PlayState = { score: 0, lives: 3, level: 1, paused: false, over: false, saved: false, run: 0 };

function reducer(state: PlayState, action: PlayAction): PlayState {
  switch (action.type) {
    case "tick": {
      // Simulated scoring from the template: level goes up near every 2500 points.
      const score = state.score + action.points;
      const level = score > 0 && score % 2500 < 100 ? state.level + 1 : state.level;
      return { ...state, score, level };
    }
    case "stats":
      return { ...state, ...action.stats };
    case "togglePause":
      return { ...state, paused: !state.paused };
    case "end":
      return { ...state, over: true };
    case "saved":
      return { ...state, saved: true };
    case "restart":
      return { ...INITIAL, run: state.run + 1 };
  }
}

export function GamePlayer({ game }: { game: Game }) {
  const { user, saveScore } = useSession();
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const [name, setName] = useState(user ? user.name : "INVITADO");
  const { score, lives, level, paused, over, saved, run } = state;
  // Real engine for this game, if registered. Otherwise the decorative arena.
  const createEngine = ENGINES[game.id];
  const engineRef = useRef<GameEngine | null>(null);

  // Random points are generated only on the client, inside the interval.
  // The interval is cleared on pause, on game over and on unmount.
  // Games with a real engine get their score from the engine instead.
  useEffect(() => {
    if (createEngine || over || paused) return;
    const t = setInterval(() => dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) }), 220);
    return () => clearInterval(t);
  }, [createEngine, over, paused]);

  // Next hides left routes with <Activity>: the engine is destroyed, so the
  // match state is reset too and coming back starts a fresh game.
  useLayoutEffect(() => {
    if (!createEngine) return;
    return () => dispatch({ type: "restart" });
  }, [createEngine]);

  // With a real engine the HUD buttons drop focus after a click: the engine
  // ignores the keyboard while a button is focused.
  const releaseFocus = (e: MouseEvent<HTMLButtonElement>) => {
    if (createEngine) e.currentTarget.blur();
  };

  const togglePause = (e: MouseEvent<HTMLButtonElement>) => {
    releaseFocus(e);
    dispatch({ type: "togglePause" });
  };

  // FIN: stop the engine without onGameOver and open the modal with the current score.
  const finish = (e: MouseEvent<HTMLButtonElement>) => {
    releaseFocus(e);
    engineRef.current?.end();
    dispatch({ type: "end" });
  };

  const save = () => {
    saveScore({ game: game.id, score, name });
    dispatch({ type: "saved" });
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink!">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={togglePause}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={finish}>
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {createEngine ? (
            <GameCanvas
              key={run}
              createEngine={createEngine}
              title={game.title}
              paused={paused}
              engineRef={engineRef}
              onStats={(stats) => dispatch({ type: "stats", stats })}
              onGameOver={() => dispatch({ type: "end" })}
              onPauseToggle={() => dispatch({ type: "togglePause" })}
            />
          ) : (
            /* Decorative arena for games without an engine yet. */
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.toUpperCase().slice(0, 10))}
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                <button type="button" className="btn yellow" onClick={save}>
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={() => dispatch({ type: "restart" })}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
