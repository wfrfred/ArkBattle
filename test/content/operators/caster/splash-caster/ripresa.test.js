// Contract: [Ripresa](../../../../../docs/content/operators/caster/splash-caster/ripresa.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";

const profile = {
    elite: 2, level: 70, potential: 5, trust: 100,
    skillIndex: 0, skillLevel: 10, module: { id: "uniequip_002_liesel", level: 3 },
};

function setup(skillIndex) {
    const parameters = resolve({ ...profile, skillIndex }, tables);
    return { ...placeOperator(battle(), create(parameters), [2, 1]), parameters };
}

const damageEvents = state => state.events.filter(event => event.type === "DAMAGE");
const hp = (state, target) => target.get(state).vitality.health.hp;

function changeAttack(state, host, addition) {
    return update(state, host, setAttackContribution({ id: "attack-test", group: null, value: [modifier({ addition })] }));
}

test("Ripresa's S1 expands the hit list and applies the talent only when it contains at least three enemies", () => {
    const { ref, parameters, state: initialized } = setup(0);
    const primary = target(initialized, [4, 1]);
    const fringe = target(primary.state, [5.5, 1]);
    const other = target(fringe.state, [4, 2.5]);
    let state = modify(other.state, ref, parameters.skill.cost, false).state;
    state = advanceUntil(state, current => damageEvents(current).length > 0, 40);
    assert.equal(damageEvents(state).length, 3);
    const boosted = parameters.attributes.attack * parameters.skill.scale * parameters.talent.scale;
    for (const hit of damageEvents(state)) near(hit.amount, boosted);

    state = advanceUntil(state, current => damageEvents(current).length > 0, 100);
    assert.deepEqual(damageEvents(state).map(hit => hit.targetUnitId), [primary.ref.id]);
    near(damageEvents(state)[0].amount, parameters.attributes.attack);
});

test("Ripresa's S2 independently reselects primary targets, with no repeated primary when candidates run out", () => {
    const { ref, parameters, state: initialized } = setup(1);
    const first = target(initialized, [3, 1]);
    const second = target(first.state, [5.8, 1]);
    const fringe = target(second.state, [1.3, 1]);
    let state = chargeAndActivate(fringe.state, ref, parameters.skill.cost).state;
    const shots = current => projectiles.all(current).toArray();
    state = advanceUntil(state, current => shots(current).length === 1, 30);
    const firstShot = shots(state)[0];
    assert.equal(firstShot.state.target, first.ref);
    state = update(state, second.ref, appear([4, 1]));
    state = advanceUntil(state, current => shots(current).length === 2, 10);
    assert.equal(shots(state)[1].state.target, second.ref);
    state = advanceTo(state, state.tick + 3);
    assert.equal(shots(state).length, 2);

    state = advanceUntil(state, current => damageEvents(current).length > 0, 50);
    const firstImpact = state.tick;
    assert.equal(damageEvents(state).length, 3);
    for (const hit of damageEvents(state)) near(hit.amount, parameters.attributes.attack * parameters.skill.scale * parameters.talent.scale);
    state = advanceUntil(state, current => ref.get(current).skill.activation === null, 10);
    assert.ok(shots(state).length > 0, "skill completes before the second projectile");
    state = advanceUntil(state, current => damageEvents(current).length > 0, 20);
    assert.equal(damageEvents(state).length, 2);
    for (const hit of damageEvents(state)) near(hit.amount, parameters.attributes.attack * parameters.skill.scale);
    assert.equal(state.tick - firstImpact, 13);
});

test("Ripresa's overlapping S2 impacts refresh one source-partitioned DoT without restarting its pulse phase", () => {
    const { ref, parameters, state: initialized } = setup(1);
    const first = target(initialized, [3, 1]);
    const second = target(first.state, [4, 1]);
    let state = chargeAndActivate(second.state, ref, parameters.skill.cost).state;
    state = advanceUntil(state, current => projectiles.all(current).toArray().length === 2, 30);

    // Change real ATK after launch. Direct impacts and periodic damage have different sampling policies.
    state = changeAttack(state, ref, 100);
    state = advanceUntil(state, current => damageEvents(current).length > 0, 50);
    const firstImpact = state.tick;
    const directPower = (parameters.attributes.attack + 100) * parameters.skill.scale;
    for (const hit of damageEvents(state)) near(hit.amount, directPower);

    const withdrawn = remove(state, ref, { reason: "RETREAT" });
    const pulseAfterWithdrawal = advanceUntil(withdrawn, current => damageEvents(current).length > 0, 40);
    assert.equal(pulseAfterWithdrawal.tick, firstImpact + 30);
    assert.equal(damageEvents(pulseAfterWithdrawal).length, 2);
    for (const hit of damageEvents(pulseAfterWithdrawal)) near(hit.amount, (parameters.attributes.attack + 100) * parameters.skill.dotScale);

    state = update(state, first.ref, appear([6, 1]));
    state = update(state, second.ref, appear([6.8, 1]));
    state = changeAttack(state, ref, 200);
    state = advanceUntil(state, current => damageEvents(current).length > 0, 30);
    state = changeAttack(state, ref, 300);
    const before = hp(state, first.ref);
    state = advanceTo(state, firstImpact + 30);
    near(before - hp(state, first.ref), (parameters.attributes.attack + 200) * parameters.skill.dotScale);
    assert.equal(damageEvents(state).length, 2);
});


test("Ripresa copies do not exclude one another's targets and retain independent periodic damage", () => {
    const { ref: first, parameters, state: initialized } = setup(1);
    const second = placeOperator(initialized, create(parameters), [1, 1]);
    const victim = target(second.state, [3, 1]);
    let state = chargeAndActivate(victim.state, first, parameters.skill.cost).state;
    state = chargeAndActivate(state, second.ref, parameters.skill.cost).state;
    state = advanceUntil(state, current => projectiles.all(current).toArray().length === 2, 30);
    state = advanceUntil(state, current => damageEvents(current).length > 0, 50);
    const impact = state.tick;
    assert.equal(damageEvents(state).length, 2);
    state = update(state, victim.ref, appear([7, 1]));
    state = advanceUntil(state, current => damageEvents(current).length > 0, 35);
    assert.equal(state.tick, impact + 30);
    assert.equal(damageEvents(state).length, 2);
    for (const hit of damageEvents(state)) near(hit.amount, parameters.attributes.attack * parameters.skill.dotScale);
});
