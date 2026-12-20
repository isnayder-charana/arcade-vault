import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games";
import { getLeaderboards } from "@/lib/leaderboard";

export const metadata: Metadata = {
  title: "Salón de la Fama · Arcade Vault",
};

export default async function HallOfFamePage() {
  const [games, leaderboards] = await Promise.all([
    getGames(),
    getLeaderboards(),
  ]);
  return <HallOfFame games={games} leaderboards={leaderboards} />;
}
