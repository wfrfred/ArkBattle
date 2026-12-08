import assert from "node:assert/strict";
import { battle } from "../../../helpers/battle.js";
import { spawn } from "../../../helpers/unit.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { step } from "../../../../dist/core/battle/index.js";
import { Hooks } from "../../../../dist/core/hook.js";
import * as skills from "../../../../dist/core/unit/capability/skill/index.js";

export const profile = {
    elite: 2,
    level: 70,
    skillIndex: 0,
    skillLevel: 10,
    potential: 1,
    trust: 100,
    module: null,
};
export function caster(definition, seed = 7) {
    return spawn(battle([], { rngState: seed }), definition, [1, 1], {
        occupancy: { tile: [1, 1], direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
}
export function enemy(state, position, taunt = 0) {
    return spawn(
        state,
        {
            id: "target",
            hooks: Hooks.empty(),
            presence: {},
            side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
            targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt), restrictions: [] },
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
            layer: { type: "AIR" },
            vitality: vitality(100000),
        },
        position,
    );
}
export function activate(state, host) {
    state = skills.modify(state, host, 100, true).state;
    const result = skills.activate(state, host.get(state).skill.ref, null);
    assert.ok(result.value);
    return result;
}
export function until(state, condition, limit = 110) {
    for (let i = 0; i < limit && !condition(state); i++) state = step(state, []);
    assert.ok(condition(state), "battle reached the expected outcome");
    return state;
}
