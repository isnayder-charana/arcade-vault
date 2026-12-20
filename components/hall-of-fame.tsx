"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";
import { seededScores } from "@/lib/scores";

const TOP_CLASS = [" top1", " top2", " top3"];

export function HallOfFame({ games }: { games: Game[] }) {
  const { user, scores } = useSession();
  const [tab, setTab] = useState(games[0]?.id ?? "");
  const rows = useMemo(() => seededScores(tab.length * 23 + 7, 12), [tab]);
  const game = games.find((g) => g.id === tab) ?? games[0];

  // "TU MEJOR MARCA": highest in-memory saved score for this game; otherwise
  // the template's fictional value. Rank and date stay fictional (no real ranking).
  const best = scores
    .filter((s) => s.game === tab)
    .reduce<number | null>(
      (max, s) => (max === null || s.score > max ? s.score : max),
      null,
    );
  const youRank = Math.floor(8 + (tab.length % 4));
  const youScore = best ?? (rows[5].score - 2400 || 9999);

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
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <div className="name">{rows[1].name}</div>
          <div className="score">{rows[1].score.toLocaleString("es-ES")}</div>
          <div className="date">{rows[1].date}</div>
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] text-gold tracking-[0.18em]!">
            CAMPEÓN
          </div>
          <div className="rank-num mt-1 text-[36px]!">01</div>
          <div className="name">{rows[0].name}</div>
          <div className="score text-[20px]!">
            {rows[0].score.toLocaleString("es-ES")}
          </div>
          <div className="date">{rows[0].date}</div>
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{rows[2].name}</div>
          <div className="score">{rows[2].score.toLocaleString("es-ES")}</div>
          <div className="date">{rows[2].date}</div>
        </div>
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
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
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow!">
                #{String(youRank).padStart(2, "0")}
              </div>
              <div className="pl text-yellow!">{user.name}</div>
              <div className="sc text-yellow! text-shadow-[0_0_6px_rgba(245,255,0,0.5)]!">
                {youScore.toLocaleString("es-ES")}
              </div>
              <div className="dt">11/05/2026</div>
            </div>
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
