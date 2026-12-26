import { normal } from "arkbattle/content/terrain/condition.js";
import { get, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { BoardDefinition } from "./core/formation/index.js";

export function boardFromMap(map: BattlefieldMap): BoardDefinition {
    return {
        rows: map.rows,
        columns: map.columns,
        tile(position) {
            const site = get(map, position)?.definition.initial;
            return site?.siteCondition === normal ? { ...site, siteCondition: null } : site;
        },
    };
}
