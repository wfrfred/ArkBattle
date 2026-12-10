import { create } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

export function setup(config, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle([], { rngState }), create(parameters), [2,1]), parameters };
}

export function enemy(state, position, layer, taunt, defense) {
    return target(state, position, {
        layer: { type: layer },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        vitality: vitality(10000, { defense: attribute(defense) }),
    });
}

export function hit(state) {
    return advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 150);
}

export function launched(state, id = "projectile_meteo_s2") {
    const shot = current => projectiles.all(current).find(p => p.definition.id === id);
    if (shot(state) === undefined) state = advanceUntil(state, current => shot(current) !== undefined, 80);
    return { state, ref: shot(state).ref };
}
