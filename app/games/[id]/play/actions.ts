"use server";

import { updateTag } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";

export type SaveScoreResult = { ok: true } | { ok: false; error: string };

const NAME_PATTERN = /^[\p{L}\p{N} _.\-]+$/u;

const fail = (error: string): SaveScoreResult => ({ ok: false, error });

// Guarda una puntuación con el cliente admin (RLS no permite insert público).
// Nunca lanza: cada fallo vuelve como `{ ok: false, error }` para el modal.
export async function saveScoreAction(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult> {
  // Los argumentos llegan del cliente: no se fía de los tipos.
  const rawName: unknown = input?.name;
  const score: unknown = input?.score;
  const gameId: unknown = input?.gameId;

  const name = typeof rawName === "string" ? rawName.trim().toUpperCase() : "";
  const nameLength = Array.from(name).length;
  if (nameLength < 1 || nameLength > 10 || !NAME_PATTERN.test(name)) {
    return fail("NOMBRE NO VÁLIDO");
  }

  if (typeof score !== "number" || !Number.isInteger(score) || score < 0) {
    return fail("PUNTUACIÓN NO VÁLIDA");
  }

  if (typeof gameId !== "string" || gameId.length === 0) {
    return fail("JUEGO NO DISPONIBLE");
  }

  try {
    const supabase = createAdminClient();

    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("playable, max_score")
      .eq("id", gameId)
      .maybeSingle();
    if (gameError) return fail("NO SE PUDO GUARDAR");
    if (!game || !game.playable) return fail("JUEGO NO DISPONIBLE");
    if (game.max_score === null || score > game.max_score) {
      return fail("PUNTUACIÓN NO VÁLIDA");
    }

    const { error: insertError } = await supabase
      .from("scores")
      .insert({ game_id: gameId, name, score });
    if (insertError) return fail("NO SE PUDO GUARDAR");
  } catch {
    // Variables ausentes, red caída o Supabase inaccesible.
    return fail("NO SE PUDO GUARDAR");
  }

  updateTag("scores");
  return { ok: true };
}
