import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { create } from "../../../../../dist/content/operators/guard/reaper/highmore/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/reaper/highmore/parameters.js";

export function setup(config = {}) {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, skillIndex: 1, skillLevel: 10, trust: 100, module: null,
        ...config,
    }, tables);
    return { ...placeOperator(battle(), create(parameters), [2,1]), parameters };
}
