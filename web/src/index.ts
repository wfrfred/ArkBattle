// Public reusable library entry for ArkBattle's 3D battlefield stage,
// read-only battle projection, and deterministic runner.
// Intentionally excludes Preact and the built-in sandbox application so
// external Meta projects (Stronghold Protocol, IS, etc.) can consume it cleanly.

export * from "./scene/index.js";
export * from "./stage/index.js";
export * from "./projection/index.js";
export * from "./runtime/index.js";
