# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault: an online platform to play games and compete for the highest score. UI text and specs are in Spanish.

Playable games: `asteroides`, `caida`, `rebote`, `serpiente` and more... (see `references\implemented-games.md`) when you need to check which games are implemented and how to implement new ones. The catalog and scores live in Supabase.

Auth is still a mock: `components/session-provider.tsx` keeps the user in memory and loses it on reload. Scores are saved by name (max 10 characters), not by user id.

## Workflow

Development follows Spec Driven Design via the `/spec` and `/spec-impl` skills from https://github.com/Klerith/fernando-skills (install: `npx skills@latest add Klerith/fernando-skills`). Write a spec before implementing features.

- Specs live in `specs/NN-slug.md`, with status Borrador, Aprobado or Implementado. Read the related specs before changing a feature: they record scope and decisions.
- `specs/.spec-config.yml`: `/spec-impl` creates the `spec-NN-slug` branch automatically and never commits.

## Commands

- `npm run dev` / `build` / `start` / `lint` / `format` / `format:check`
- `npm run supabase:check`: verifies the Supabase connection using `.env.local`.
- `npm run db:new <name>`: creates a migration. `npm run db:push`: applies migrations to the **remote** project. `npm run db:types`: regenerates `lib/supabase/database.types.ts` (never edit it by hand).

No test framework is configured. Verify with `lint`, `build` and the browser. Save Playwright screenshots in `.playwright-screenshots/`.

Dependencies are tracked in `pnpm-lock.yaml`; `package-lock.json` is outdated.

## Stack notes

- Next.js 16.5 (App Router), React 19.3, TypeScript strict, Tailwind CSS 4. Next APIs differ from older versions: check `node_modules/next/dist/docs/` before writing Next-specific code.
- `next.config.ts` enables `cacheComponents` (data fetching is dynamic by default; opt into caching with the `"use cache"` directive; PPR is the default; no `runtime` segment export allowed — see `guides/migrating-to-cache-components.md` in the bundled docs) and `partialPrefetching` (links prefetch only static parts unless `prefetch={true}`; requires `cacheComponents`). Also `experimental.agentFeedback`.
- Read `params` and `searchParams` inside `<Suspense>` so the static shell stays prerenderable.
- Tailwind 4 is wired through a Turbopack loader rule (`@tailwindcss/turbopack`) for `*.css`, not PostCSS. Theme tokens are exposed in `app/globals.css` via `@theme inline`; their values, component styles and game covers (`cover-<id>`) live in `app/arcade-theme.css`.
- Route props use the generated global types (e.g. `LayoutProps<"/">`, `PageProps<...>`), from `.next/types` — run `dev` or `build` to regenerate them.
- Path alias `@/*` maps to the repo root.
- Environment variables are documented in `.env.example`.

## Architecture

Routes: `/` (landing), `/games` (library), `/games/[id]` (detail), `/games/[id]/play` (player), `/salon-de-la-fama` (leaderboards), `/about` (contact form, sent with Resend), `/login`. Old `/juegos/*` URLs redirect to `/games/*`.

### Game engines

- Each engine lives in `lib/engines/<id>/` and implements `CreateEngine` from `lib/engines/types.ts`. Register it in `ENGINES` (`lib/engines/index.ts`); never branch on `game.id` in components.
- The platform (`components/game-player.tsx`) owns the HUD, the pause overlay and the "FIN DEL JUEGO" modal. The canvas must not draw score, lives, level or game over.
- `onStats` sends a full snapshot. `lives` and `level` are optional: the HUD hides any field the engine omits.
- `P` and `Escape` always pause.

### Data (Supabase)

- Tables `games` and `scores`; views `leaderboard` (best score per name and game) and `game_stats`. RLS allows public reads only.
- Change the catalog only with a new migration in `supabase/migrations/`. Never edit an applied migration. No test data in `scores`.
- Clients in `lib/supabase/`: `public.ts` (no cookies, the only one valid inside `"use cache"`), `server.ts` (reads cookies, use inside `<Suspense>`), `client.ts` (browser), `admin.ts` (secret key, bypasses RLS, server only).
- `lib/games.ts` and `lib/leaderboard.ts` hold the cached reads, tagged `games` and `scores`. `lib/games.ts` is server-only: Client Components import values from `lib/game-meta.ts`.
- Scores are written only by `saveScoreAction` (`app/games/[id]/play/actions.ts`). It validates against `playable` and `max_score`, then calls `updateTag("scores")`. It must not import engines.

### References

`references/` is read-only: UI templates, original games to port and source assets. Use original names and art; do not copy commercial brands.

## Skills

Usa siempre /frontend-design para diseñar la interfaz de usuario.

- `/add-game <carpeta de references/started-games/ o descripción>`: project skill (`.claude/skills/add-game/`), invoked only by the user. It writes the spec for a new game and no code; implement it with `/spec-impl`.
- `/spec` and `/spec-impl`: see Workflow.

## Tooling

- A `PostToolUse` hook (`.claude/hooks/format-and-lint.mjs`) runs Prettier and `eslint --fix` on every file changed with Write or Edit. Fix any ESLint errors it reports.
- `.mcp.json` configures the Supabase MCP server, which points at the remote project.
