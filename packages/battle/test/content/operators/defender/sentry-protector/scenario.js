import { resolve } from "../../../../../dist/content/operators/defender/sentry-protector/underflow/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/sentry-protector/underflow/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

export function setup(configuration = {}) {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100,
        skillIndex: 0, skillLevel: 10, module: null,
        ...configuration,
    }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}

export function blockableTarget(state, position) {
    return target(state, position, {
        blockable: { volume: 1, restrictions: [] },
    });
}
