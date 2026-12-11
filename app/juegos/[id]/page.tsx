import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonColorClass, GAMES, getGame } from "@/lib/games";
import { seededScores } from "@/lib/scores";

export function generateStaticParams() {
  return GAMES.map((game) => ({ id: game.id }));
}

export async function generateMetadata({ params }: PageProps<"/juegos/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = getGame(id);
  return { title: game ? `${game.title} · Arcade Vault` : "Arcade Vault" };
}

export default async function GameDetailPage({ params }: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  const top = seededScores(game.id.length * 23 + 7, 5);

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
            <div className="v">{game.best.toLocaleString("es-ES")}</div>
          </div>
          <div>
            <div className="l">Partidas</div>
            <div className="v">{game.plays}</div>
          </div>
          <div>
            <div className="l">Categoría</div>
            <div className="v">{game.cat}</div>
          </div>
        </div>

        <div className="detail-actions">
          <Link
            href={`/juegos/${game.id}/jugar`}
            className={("btn lg " + buttonColorClass(game.color)).trim()}
          >
            JUGAR
          </Link>
          <Link href="/" className="btn lg ghost">
            VOLVER
          </Link>
        </div>

        <div className="leaderboard">
          <h3>TOP 5</h3>
          {top.map((row) => (
            <div key={row.rank} className={"lb-row" + (row.rank <= 3 ? ` top${row.rank}` : "")}>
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
