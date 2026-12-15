import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { create } from "../../../../../dist/content/operators/guard/reaper/highmore/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/reaper/highmore/parameters.js";
import { create as createEntelechia } from "../../../../../dist/content/operators/guard/reaper/entelechia/unit.js";
import { resolve as resolveEntelechia } from "../../../../../dist/content/operators/guard/reaper/entelechia/parameters.js";

export function setup(config = {}) {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, skillIndex: 1, skillLevel: 10, trust: 100, module: null,
        ...config,
    }, tables);
    return { ...placeOperator(battle(), create(parameters), [2,1]), parameters };
}

export function entelechia(skillIndex, config = {}) {
    const parameters = resolveEntelechia({
        elite: 2, level: 90, potential: 1, skillIndex, skillLevel: 10, trust: 100, module: null,
        ...config,
    }, tables);
    return { ...placeOperator(battle(), createEntelechia(parameters), [2,1]), parameters };
}
