// Contract: [Click](../../../../../../../docs/content/operators/caster/mech-accord-caster/click.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndActivate, placeOperator, target as spawnTarget } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";

const profile = { elite: 2, level: 70, skillIndex: 0, skillLevel: 10, potential: 1, trust: 100, module: null };

function setup(parameters, rngState = 7) {
    return placeOperator(battle([], { rngState }), create(parameters), [1, 1]);
}
function enemy(state, position, taunt = 0) {
    return spawnTarget(state, position, {
        layer: { type: "AIR" }, vitality: vitality(100000),
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
    });
}

test("Click's synchronized drone and body roll independently and apply stun before damage", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = setup(parameters, 1);
    const victim = enemy(source.state, [3, 1]);
    const impacts = [];
    let state = update(victim.state, victim.ref, setHook(targetFormula, {
        id: "observe-stun", priority: 0,
        invoke(battle, _context, value) {
            const stuns = forHost(battle, victim.ref).filter(effect => effect.definition === stun).toArray();
            impacts.push(stuns.length);
            return { state: battle, value };
        },
    }));
    state = chargeAndActivate(state, source.ref, 100).state;
    const droneDraw = next(state.execution.rngState);
    const bodyDraw = next(droneDraw.state);
    assert.ok(droneDraw.value >= parameters.skill.stunChance && bodyDraw.value < parameters.skill.stunChance);
    state = advanceUntil(state, () => impacts.length === 2, 110);
    assert.deepEqual(impacts, [0, 1]);
    assert.equal(state.execution.rngState, bodyDraw.state);
});
