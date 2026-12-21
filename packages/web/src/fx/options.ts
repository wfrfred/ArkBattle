import type { TerrainKind } from "../scene/index.js";

export interface FxRendererOptions {
    readonly resourceBaseUrl: string;
}

export interface FxPreload {
    readonly unitIds: readonly string[];
    readonly skillIds?: readonly string[];
    readonly equippedSkills?: ReadonlyMap<string, string>;
    readonly terrains: readonly TerrainKind[];
}
