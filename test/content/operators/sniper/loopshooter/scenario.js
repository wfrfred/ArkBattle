import { resolve } from "../../../../../dist/content/operators/sniper/loopshooter/brigid/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/loopshooter/brigid/unit.js";
import { all } from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

export function brigid(overrides = {}) {
    const parameters = resolve({
        elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: null, ...overrides,
    }, tables);
    return { parameters, ...placeOperator(battle(), create(parameters), [1, 1]) };
}

export function shot(state) {
    return all(state).find(projectile => projectile.definition.id.startsWith("projectile_chr_brigid"));
}
