import { initialize, initialCard, initialUnit, initialEffect } from "../../dist/core/battle/index.js";
import { createBattleState as createState } from "../../dist/core/battle/state.js";
import { initialize as initializeDeployment } from "../../dist/core/battle/deployment/index.js";
import { create as createMap } from "../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../dist/core/battlefield/map/tiles.js";
import { all } from "../../dist/core/unit/query.js";
import { normal } from "../../dist/content/terrain/definition.js";

export const emptyDeployment = {
    costCeiling: 99,
    dp: { initial: 0, min: 0, max: 99, recoveryInterval: null },
    slot: { limit: null },
};

export function createBattleState(battlefield) {
    return createState(battlefield, initializeDeployment(emptyDeployment));
}

export function battle(initialUnits = [], {
    rows = 3, columns = 8, siteCondition = null, initialCards = [], initialEffects = [], ...options
} = {}) {
    const definition = {
        terrain: normal.create({}),
        initial: {
            elevation: "LOWLAND",
            placement: "ALL",
            passability: "ALL",
            walkCost: 1,
            allowsBlocking: true,
            siteCondition,
            collision: null,
        },
    };
    const tiles = Array.from({ length: rows * columns }, () => createTile(definition)).reduce(
        (entries, tile) => entries.add(tile),
        Tiles.empty(),
    );
    return initialize({
        map: createMap(rows, columns, tiles, [], []),
        initialEffects: initialEffects.map(initialEffect),
        initialUnits: initialUnits.map(initialUnit),
        lifePoints: { balance: 0, temporary: 0 },
        schedule: { waves: [], branches: {} },
        moveMultiplier: 1,
        pushMultiplier: 0.5,
        deployment: emptyDeployment,
        initialCards: initialCards.map(initialCard),
        rngState: 7,
        ...options,
    });
}

export function get(state, id) {
    return all(state).find((unit) => unit.ref.id === id);
}
