import { create } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { resolve as resolveW } from "../../../../../dist/content/operators/sniper/artilleryman/w/parameters.js";
import { create as createW } from "../../../../../dist/content/operators/sniper/artilleryman/w/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";

const base = {
    elite: 2,
    level: 70,
    potential: 1,
    trust: 100,
    skillIndex: 0,
    skillLevel: 10,
    module: null,
};

export function setup(config, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle([], { rngState }), create(parameters), [2, 1]), parameters };
}

export function enemy(state, position, layer, taunt, defense) {
    return target(state, position, {
        layer: { type: layer },
        targetable: {
            category: "DEFAULT",
            hatred: "ROUTE_DISTANCE",
            taunt: attribute(taunt, -2, 2),
            restrictions: [],
        },
        vitality: vitality(10000, { defense: attribute(defense) }),
    });
}

export function hit(state) {
    return advanceUntil(state, (current) => current.events.some((e) => e.type === "DAMAGE"), 150);
}

export function launched(state, id = "projectile_meteo_s2") {
    const shot = (current) => projectiles.all(current).find((p) => p.definition.id === id);
    if (shot(state) === undefined)
        state = advanceUntil(state, (current) => shot(current) !== undefined, 80);
    return { state, ref: shot(state).ref };
}

export const x = { id: "uniequip_002_cqbw", level: 3 };

export function setupW(skillIndex, module = null, config = {}, options = {}) {
    const parameters = resolveW({ ...base, level: 90, skillIndex, module, ...config }, tables);
    return {
        ...placeOperator(battle([], { ...options }), createW(parameters), [1, 1]),
        attack: parameters.attributes.attack,
    };
}

export function block(state, enemy) {
    const ally = target(state, enemy.get(state).position, {
        side: { value: "ALLY" },
        blocker: {
            capacity: 1,
            rule: blocker.ground,
            calculateOffset: blocking.calculateOffset,
            restrictions: [],
        },
    });
    return blocking.acquire(ally.state, ally.ref, enemy);
}
