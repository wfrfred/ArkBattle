import { Hooks } from "../../dist/core/hook.js";
import { tiles as tileEntries } from './tiles.js';
import { normal } from '../../dist/content/terrain/definition.js';
import { add, initialize as initializeUnit, ref } from "../../dist/core/unit/index.js";
import { createBattleState } from "./battle.js";
import { create } from "../../dist/core/battlefield/state.js";
import { create as createMap } from "../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../dist/core/battlefield/map/tile.js";
import { normal as normalSite } from "../../dist/content/terrain/condition.js";

const tile = createTile({
    terrain: normal.create({}),
    initial: {
        elevation: "LOWLAND", placement: "ALL", passability: "ALL",
        walkCost: 1, allowsBlocking: true, siteCondition: normalSite, collision: null,
    },
});
const map = createMap(1, 32, tileEntries(Array(32).fill(tile)), [], []);

export function fixtureBattle(tick = 0) {
    return { ...createBattleState(create(map)), tick };
}

export function initialize({ id = 0, tick = 0, ...input }) {
    const battle = fixtureBattle(tick);
    const fixture = { ...battle, execution: { ...battle.execution, nextUnitId: id } };

    return initializeUnit(fixture, { hooks: Hooks.empty(), initial: {}, ...input }).value;
}

export function spawn(state, definition, position, initial = {}) {
    const created = initializeUnit(state, { definition, position, initial, hooks: Hooks.empty() });
    return { state: add(created.state, created.value), ref: ref(created.value) };
}

export function getUnit(battle, id) {
    return [...battle.battlefield.units.values()].find((unit) => unit.ref.id === id);
}
