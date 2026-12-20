import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGames } from "@/lib/games";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((game) => ({ id: game.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/games/[id]/play">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return {
    title: game ? `Jugando ${game.title} · Arcade Vault` : "Arcade Vault",
  };
}

// `params` is URL data: it is read inside <Suspense> so the shared App Shell
// stays reusable across links (instant navigations with partialPrefetching).
export default function PlayPage({ params }: PageProps<"/games/[id]/play">) {
  return (
    <Suspense fallback={<PlayerSkeleton />}>
      <Player params={params} />
    </Suspense>
  );
}

function PlayerSkeleton() {
  return (
    <div className="av-player" aria-busy="true">
      <div className="player-hud"></div>
      <div className="crt">
        <div className="crt-screen"></div>
      </div>
    </div>
  );
}

async function Player({
  params,
}: {
  params: PageProps<"/games/[id]/play">["params"];
}) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
