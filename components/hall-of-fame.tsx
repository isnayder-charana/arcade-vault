"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getPlayerBestAction } from "@/app/salon-de-la-fama/actions";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/game-meta";
import type { LeaderboardRow } from "@/lib/leaderboard";

const TOP_CLASS = [" top1", " top2", " top3"];

// Result of getPlayerBestAction, keyed by the game and name it was asked for,
// so a stale answer is never shown for another tab or user.
type PlayerBest =
  | { key: string; status: "done"; row: LeaderboardRow | null }
  | { key: string; status: "error" };

function PodiumSlot({
  row,
  place,
  className,
}: {
  row: LeaderboardRow | undefined;
  place: 1 | 2 | 3;
  className: string;
}) {
  const gold = place === 1;
  return (
    <div className={"podium-slot " + className}>
      {gold && (
        <div className="pixel text-[9px] text-gold tracking-[0.18em]!">
          CAMPEÓN
        </div>
      )}
      <div className={"rank-num" + (gold ? " mt-1 text-[36px]!" : "")}>
        {String(place).padStart(2, "0")}
      </div>
      <div className="name">{row?.name ?? "---"}</div>
      <div className={"score" + (gold ? " text-[20px]!" : "")}>
        {row ? row.score.toLocaleString("es-ES") : "---"}
      </div>
      <div className="date">{row?.date ?? "---"}</div>
    </div>
  );
}

export function HallOfFame({
  games,
  leaderboards,
}: {
  games: Game[];
  leaderboards: Record<string, LeaderboardRow[]>;
}) {
  const { user } = useSession();
  const [tab, setTab] = useState(games[0]?.id ?? "");
  const rows = leaderboards[tab] ?? [];
  const game = games.find((g) => g.id === tab) ?? games[0];

  // "TU MEJOR MARCA": real best and rank of the mock user's name in this game.
  const userName = user?.name ?? null;
  const bestKey = userName ? `${tab}|${userName}` : null;
  const [best, setBest] = useState<PlayerBest | null>(null);

  useEffect(() => {
    if (!bestKey || !userName) return;
    let active = true;
    getPlayerBestAction(tab, userName)
      .then((row) => {
        if (active) setBest({ key: bestKey, status: "done", row });
      })
      .catch(() => {
        if (active) setBest({ key: bestKey, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [bestKey, tab, userName]);

  const current = best && best.key === bestKey ? best : null;

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot row={rows[1]} place={2} className="silver" />
        <PodiumSlot row={rows[0]} place={1} className="gold" />
        <PodiumSlot row={rows[2]} place={3} className="bronze" />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.length === 0 && (
          <div key={tab + "-empty"} className="tr empty">
            SIN PUNTUACIONES TODAVÍA. ¡SÉ EL PRIMERO!
          </div>
        )}
        {rows.map((r, i) => (
          <div
            key={tab + r.name}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{r.score.toLocaleString("es-ES")}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && game && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            {current?.status === "done" && current.row ? (
              <div
                key={current.key}
                className="tr you"
                style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
              >
                <div className="rk text-yellow!">
                  #{String(current.row.rank).padStart(2, "0")}
                </div>
                <div className="pl text-yellow!">{current.row.name}</div>
                <div className="sc text-yellow! text-shadow-[0_0_6px_rgba(245,255,0,0.5)]!">
                  {current.row.score.toLocaleString("es-ES")}
                </div>
                <div className="dt">{current.row.date}</div>
              </div>
            ) : (
              <div className="tr you empty" aria-live="polite">
                {!current
                  ? "BUSCANDO TU MARCA…"
                  : current.status === "error"
                    ? "NO SE PUDO CARGAR TU MARCA"
                    : `SIN MARCA EN ${game.title}`}
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
