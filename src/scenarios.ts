// Compatibility entry point. The default provider is fully local: no fetch or keys.
export {
  generateMap,
  presetMap,
  themes,
  difficulties,
  defaultMapSettings,
} from "./ai/localGenerator";
export type { MapRequest, GameMap } from "./ai/localGenerator";
