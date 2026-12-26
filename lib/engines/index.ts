import { createAsteroidesEngine } from "./asteroides/engine";
import { createCaidaEngine } from "./caida/engine";
import { createReboteEngine } from "./rebote/engine";
import { createSerpienteEngine } from "./serpiente/engine";
import type { CreateEngine } from "./types";

// Game id → engine. Games missing here keep the decorative arena.
export const ENGINES: Partial<Record<string, CreateEngine>> = {
  asteroides: createAsteroidesEngine,
  caida: createCaidaEngine,
  rebote: createReboteEngine,
  serpiente: createSerpienteEngine,
};
