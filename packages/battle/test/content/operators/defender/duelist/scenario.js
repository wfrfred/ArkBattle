import { resolve } from "../../../../../dist/content/operators/defender/duelist/aurora/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/duelist/aurora/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { vitality } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

export const moduleX = { id: "uniequip_002_aurora", level: 1 };

export function setup(overrides = {}) {
    const parameters = resolve({ ...profile, ...overrides }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}

export function enemy(state) {
    return target(state, [2, 1.2], {
        vitality: vitality(100000),
        blockable: { volume: 1, restrictions: [] },
    });
}
