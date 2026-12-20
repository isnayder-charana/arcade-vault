import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonColorClass, formatPlays, getGame, getGames } from "@/lib/games";
import { getLeaderboards } from "@/lib/leaderboard";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((game) => ({ id: game.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/games/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return { title: game ? `${game.title} · Arcade Vault` : "Arcade Vault" };
}

// `params` is URL data: it is read inside <Suspense> so the shared App Shell
// stays reusable across links (instant navigations with partialPrefetching).
export default function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<GameDetailSkeleton />}>
      <GameDetail params={params} />
    </Suspense>
  );
}

function GameDetailSkeleton() {
  return (
    <div className="av-detail" aria-busy="true">
      <div className="detail-cover"></div>
      <div className="detail-info"></div>
    </div>
  );
}

async function GameDetail({
  params,
}: {
  params: PageProps<"/games/[id]">["params"];
}) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  const top = ((await getLeaderboards())[game.id] ?? []).slice(0, 5);

  return (
    <div className="av-detail fade-in">
      <div className="detail-cover">
        <div className={"cover-bg " + game.cover}></div>
      </div>

      <div className="detail-info">
        <h2>{game.title}</h2>
        <div className="detail-tags">
          <span>{game.cat}</span>
          <span>{game.cat === "VERSUS" ? "VERSUS" : "1 JUGADOR"}</span>
        </div>
        <p>{game.long}</p>

        <div className="stat-strip">
          <div>
            <div className="l">Mejor puntuación</div>
            <div className="v">
              {game.best === null ? "---" : game.best.toLocaleString("es-ES")}
            </div>
          </div>
          <div>
            <div className="l">Partidas</div>
            <div className="v">{formatPlays(game.plays)}</div>
          </div>
          <div>
            <div className="l">Categoría</div>
            <div className="v">{game.cat}</div>
          </div>
        </div>

        <div className="detail-actions">
          <Link
            href={`/games/${game.id}/play`}
            className={("btn lg " + buttonColorClass(game.color)).trim()}
          >
            JUGAR
          </Link>
          <Link href="/games" className="btn lg ghost">
            VOLVER
          </Link>
        </div>

        <div className="leaderboard">
          <h3>TOP 5</h3>
          {top.length === 0 && (
            <div className="lb-row lb-empty">
              SIN PUNTUACIONES TODAVÍA. ¡SÉ EL PRIMERO!
            </div>
          )}
          {top.map((row) => (
            <div
              key={row.rank}
              className={"lb-row" + (row.rank <= 3 ? ` top${row.rank}` : "")}
            >
              <div className="rk">#{String(row.rank).padStart(2, "0")}</div>
              <div className="pl">{row.name}</div>
              <div className="sc">{row.score.toLocaleString("es-ES")}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
