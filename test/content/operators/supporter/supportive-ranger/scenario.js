import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/supporter/supportive-ranger/toska/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/supportive-ranger/toska/unit.js";

export function setup(skillIndex, config = {}) {
    const parameters = resolve(
        {
            elite: 2,
            level: 90,
            potential: 6,
            trust: 100,
            module: null,
            skillIndex,
            skillLevel: 10,
            ...config,
        },
        tables,
    );
    return {
        ...placeOperator(battle(), create(parameters), [2, 1]),
        power: parameters.attributes.attack,
    };
}
