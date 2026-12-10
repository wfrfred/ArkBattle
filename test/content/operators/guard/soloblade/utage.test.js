// Contract: [Content](../../../../../docs/content/operators/guard/soloblade/utage.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { near as approximate, advanceTo, advanceUntil } from "../../../../helpers/scenario.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { build, setup, target, hp, hit } from "./scenario.js";

test("Utage S2 applies a single deployment LOSS then uses Arts until the timed bonus ends", () => {
    const configuration = { skillIndex: 1 };
    const resolved = build(configuration);
    const { state: initial, ref: host } = setup(configuration);
    assert.equal(hp(initial, host), resolved.attributes.maxHp / 2);
    assert.equal(initial.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === host.id).length, 1);
    const enemy = target(initial, "ENEMY", [2, 0], 100000);
    const damageToEnemy = state => state.events.find(event => event.type === "DAMAGE" && event.targetUnitId === enemy.ref.id);
    let state = advanceUntil(enemy.state, damageToEnemy, 35);
    const first = damageToEnemy(state);
    assert.equal(first.damageType, "ARTS");
    approximate(first.amount, resolved.attributes.attack * 2.1);
    assert.ok(actions.hasExecution(state, host, "utage/s2-attack"));

    state = advanceTo(state, resolved.skill.durationTicks);
    const previous = actions.forUnit(state, host)[0];
    state = step(state, []);
    assert.ok(state.events.some(event => event.type === "ACTION_CANCELLED" && event.sourceUnitId === host.id));
    assert.equal(previous.get(state), undefined);
    assert.ok(actions.hasExecution(state, host, "normal-attack"));
    state = advanceUntil(state, damageToEnemy, 50);
    const next = damageToEnemy(state);
    assert.equal(next.damageType, "PHYSICAL");
    approximate(next.amount, resolved.attributes.attack);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);
});

test("S1 interrupts attacking, sets zero blocker capacity, and regenerates maximum HP", () => {
    const { state: initial, ref: host } = setup();
    const full = hp(initial, host);
    const enemy = target(hit(initial, host, full / 2).state, "ENEMY", [1.5, 0]);
    let state = blocking.search(enemy.state, host);
    assert.equal(blocking.blockerOf(state, enemy.ref), host);
    state = advanceActions(state);
    assert.ok(actions.hasExecution(state, host, null));
    state = skills.modify(state, host, 5, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    assert.equal(actions.hasExecution(state, host, null), false);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 0);
    assert.equal(blocking.blockerOf(state, enemy.ref), undefined);
    state = advanceTo(state, 30);
    approximate(hp(state, host), full * 0.6);
    assert.equal(hp(state, enemy.ref), 10000);
    state = advanceTo(state, 241);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 1);
    assert.equal(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    state = advanceTo(state, 281);
    assert.ok(hp(state, enemy.ref) < 10000);
});

test("Utage's Cold Blood increases attack and defense strictly below its HP threshold", () => {
    const configuration = { module: { id: "uniequip_002_utage", level: 3 } };
    const resolved = build(configuration);
    const { state: initial, ref: host } = setup(configuration);
    const full = hp(initial, host);
    const threshold = full * resolved.coldBlood.threshold;
    const stats = state => [
        resolveAttack(state, host.get(state)),
        vitality.resolveDefense(state, host.get(state)),
    ];
    const baseStats = stats(initial);
    let state = step(hit(initial, host, full - threshold).state, []);
    assert.deepEqual(stats(state), baseStats);
    state = step(hit(state, host, 1).state, []);
    approximate(stats(state)[0], baseStats[0] * (1 + resolved.coldBlood.attack));
    approximate(stats(state)[1], baseStats[1] * (1 + resolved.coldBlood.defense));
    state = step(vitality.increaseHp(state, host, 1).state, []);
    assert.deepEqual(stats(state), baseStats);
});
