// Contract: [Minimalist](../../../../../docs/content/operators/caster/mech-accord-caster/minimalist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/minimalist/unit.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/minimalist/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../../helpers/battle.js";
import { near, placeOperator, target as enemy } from "../../../../helpers/scenario.js";

test("Minimalist S2 spends one charge on two releases, with independent critical rolls for all four hits", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100,
        skillIndex: 1, skillLevel: 10, module: { id: "uniequip_002_malist", level: 3 },
    }, tables);
    const host = placeOperator(battle([], { rngState: 3 }), create(parameters), [1, 1]);
    const target = enemy(host.state, [3, 1]);
    let state = modify(target.state, host.ref, parameters.skill.sp.capacity, false).state;
    const attack = resolveAttack(state, host.ref.get(state));
    const initialSp = host.ref.get(state).skill.sp.value;
    const damage = [];
    const releases = [];
    let seed = state.execution.rngState;
    for (let i = 0; i < 110 && damage.length < 4; i++) {
        state = step(state, []);
        releases.push(...state.events.filter(event => event.type === "ACTION_RELEASED"));
        for (const event of state.events.filter(event => event.type === "DAMAGE")) {
            assert.equal(event.targetUnitId, target.ref.id);
            damage.push(event);
            seed = next(seed).state;
        }
        assert.equal(state.execution.rngState, seed);
    }

    assert.equal(releases.length, 2);
    assert.ok(releases[0].tick < releases[1].tick);
    assert.equal(damage.length, 4);
    assert.ok(damage[0].tick === damage[1].tick && damage[1].tick < damage[2].tick);
    assert.equal(damage[2].tick, damage[3].tick);

    const power = attack * parameters.skill.scale;
    const critical = parameters.talent.scale;
    const first = parameters.initialScale;
    const second = first + parameters.scalePerStack;
    [power, power * first * critical, power, power * second * critical].forEach(
        (expected, index) => near(damage[index].amount, expected),
    );
    assert.equal(host.ref.get(state).skill.sp.value, initialSp - parameters.skill.cost);
});
