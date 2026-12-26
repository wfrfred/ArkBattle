import { normal } from "arkbattle/content/terrain/condition.js";
import { get, type Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { BoardDefinition } from "./core/index.js";

export function boardFromMap(map: BattlefieldMap): BoardDefinition {
    return {
        rows: map.rows,
        columns: map.columns,
        tile(position) {
            const site = get(map, position)?.definition.initial;
            if (!site) {
                return undefined;
            }

            const { placement, elevation, passability, siteCondition } = site;

            return {
                placement,
                elevation,
                passability,
                siteCondition: siteCondition === normal ? null : siteCondition,
            };
        },
    };
}
