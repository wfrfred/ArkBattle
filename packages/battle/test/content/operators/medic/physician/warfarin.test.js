// Contract: [Warfarin](../../../../../../../docs/content/operators/medic/physician/warfarin.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { resolve } from "../../../../../dist/content/operators/medic/physician/warfarin/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/physician/warfarin/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

function physician(skillIndex) {
    return create(resolve({
        elite: 2, level: 80, potential: 1, skillIndex, skillLevel: 10, trust: 100,
        module: { id: "uniequip_002_bldsk", level: 3 },
    }, tables));
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const sp = (state, ref) => ref.get(state).skill.sp.value;
const hit = (state, target, power) =>
    damage(state, { attackHit: null, source: null, target, parameters: parameters(power, "TRUE") }).state;

test("Emergency Triage at half HP applies PHY-X to the MaxHP heal before checking the basic heal anew", () => {
    const medic = placeOperator(battle(), physician(0), [1, 1]);
    const ally = target(medic.state, [2, 1], { side: { value: "ALLY" } });
    const ready = skills.modify(ally.state, medic.ref, 4, false).state;
    const attack = resolveAttack(ready, medic.ref.get(ready));
    const urgent = advanceTo(hit(ready, ally.ref, 5000), 20);
    near(hp(urgent, ally.ref), 5000 + 2500 * 1.15 + attack);
    const ordinary = advanceTo(hit(ready, ally.ref, 4999), 20);
    near(hp(ordinary, ally.ref), 5001 + attack);
    assert.ok(sp(ordinary, medic.ref) >= 4);
});

test("Blood Sample Recycle awards uncredited elite deaths without rerolling a skill-less ally", () => {
    for (const [rngState, allySp] of [[7, 4], [1, 0]]) {
        const medic = placeOperator(battle([], { rngState }), physician(0), [1, 1]);
        const ally = placeOperator(medic.state, physician(0), [2, 1]);
        const noSkill = target(ally.state, [3, 1], { side: { value: "ALLY" } });
        const enemy = target(noSkill.state, [1, 2], { rank: { value: "ELITE" } });
        const state = hit(enemy.state, enemy.ref, 10000);
        assert.equal(sp(state, medic.ref), 4);
        assert.equal(sp(state, ally.ref), allySp);
    }
});

test("Unstable Plasma drains each recipient's MaxHP after a full interval and outlives the caster", () => {
    const medic = placeOperator(battle(), physician(1), [1, 1]);
    const ally = target(medic.state, [2, 1], { side: { value: "ALLY" } });
    const maxHp = hp(ally.state, medic.ref);
    const state = advanceTo(chargeAndRequest(ally.state, medic.ref, 10), 40);
    near(resolveAttack(state, ally.ref.get(state)), 19);
    near(hp(state, ally.ref), 10000);
    const first = advanceTo(state, 50);
    near(hp(first, medic.ref), maxHp * 0.97);
    near(hp(first, ally.ref), 9700);
    const next = advanceTo(remove(first, medic.ref, { reason: "RETREAT" }), 80);
    near(hp(next, ally.ref), 9400);
});
