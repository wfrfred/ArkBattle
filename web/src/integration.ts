// Public integration entry connecting ArkBattle Core to arkbattle-web's Scene contracts.
// Externalizes `arkbattle/*` so callers, projection, and BattleRunner share one Core module instance.

export * from "./projection/index.js";
export * from "./runtime/index.js";
