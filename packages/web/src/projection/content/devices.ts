import type { PresentationModule } from "../presentations.js";

export const loaders = new Map<string, () => Promise<PresentationModule>>([
    ["trap_1105_accrate", () => Promise.resolve({ visualKind: "CRATE" })],
    ["trap_1106_achplat", () => Promise.resolve({ visualKind: "PLATFORM" })],
]);
