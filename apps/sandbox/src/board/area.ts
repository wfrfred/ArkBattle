import type { TileCoord } from "arkbattle-web";
import type { BattlePlan } from "../scenario.js";

export interface PreparationArea {
    readonly group: "sub_01" | "sub_03";
    readonly left: number;
    readonly bottom: number;
    readonly hand: readonly TileCoord[];
    readonly equipment: readonly TileCoord[];
    readonly entrances: readonly TileCoord[];
    readonly pen: readonly TileCoord[];
}

export function preparationArea(plan: BattlePlan): PreparationArea {
    return plan.bossEnemyId === null ? plan.map.preparation : plan.map.bossPreparation;
}
