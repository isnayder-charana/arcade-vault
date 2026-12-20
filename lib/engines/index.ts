import { createAsteroidesEngine } from "./asteroides/engine";
import type { CreateEngine } from "./types";

// Game id → engine. Games missing here keep the decorative arena.
export const ENGINES: Partial<Record<string, CreateEngine>> = {
  asteroides: createAsteroidesEngine,
};
