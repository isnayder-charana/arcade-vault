# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault: an online platform to play games and compete for the highest score. Currently a fresh `create-next-app` scaffold (only `app/layout.tsx`, `app/page.tsx`, `app/globals.css`).

Development follows Spec Driven Design via the `/spec` and `/spec-impl` skills from https://github.com/Klerith/fernando-skills (install: `npx skills@latest add Klerith/fernando-skills`). Write a spec before implementing features.

## Commands

- `npm run dev` — dev server (Turbopack) at http://localhost:3000
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)

No test framework is configured yet.

## Stack notes

- Next.js 16.5 (App Router), React 19.3, TypeScript strict, Tailwind CSS 4. Next APIs differ from older versions: check `node_modules/next/dist/docs/` before writing Next-specific code.
- `next.config.ts` enables `cacheComponents` (data fetching is dynamic by default; opt into caching with the `"use cache"` directive; PPR is the default; no `runtime` segment export allowed — see `guides/migrating-to-cache-components.md` in the bundled docs) and `partialPrefetching` (links prefetch only static parts unless `prefetch={true}`; requires `cacheComponents`). Also `experimental.agentFeedback`.
- Tailwind 4 is wired through a Turbopack loader rule (`@tailwindcss/turbopack`) for `*.css`, not PostCSS. Theme tokens live in `app/globals.css` via `@theme inline`.
- Route props use the generated global types (e.g. `LayoutProps<"/">`, `PageProps<...>`), from `.next/types` — run `dev` or `build` to regenerate them.
- Path alias `@/*` maps to the repo root.
