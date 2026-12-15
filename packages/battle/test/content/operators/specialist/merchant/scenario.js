import { tables } from "../../../../helpers/tables.js";
import { deployOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/merchant/lee/parameters.js";
import * as lee from "../../../../../dist/content/operators/specialist/merchant/lee/unit.js";

export function setup(overrides = {}) {
    const parameters = resolve(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            module: null,
            skillIndex: 0,
            skillLevel: 10,
            ...overrides,
        },
        tables,
    );
    return { ...deployOperator(lee, parameters, [2, 1]), parameters };
}
