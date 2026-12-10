// Contract: [Content](../../../../../docs/content/operators/guard/soloblade/utage.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/soloblade/utage/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target as addTarget, near as approximate, advanceTo, advanceUntil } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute, vitality as vitalityDefinition } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const build = (configuration = {}) => resolve({ ...base, ...configuration }, tables);
const setup = (configuration = {}) => placeOperator(
    battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(build(configuration)), [1, 0],
);
function target(state, side = "ENEMY", position = [2, 0], maxHp = 10000) {
    return addTarget(state, position, {
        side: { value: side }, profession: { base: "TRAP", sub: null, extra: [] },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        blockable: { volume: 1, restrictions: [] },
        vitality: vitalityDefinition(maxHp),
    });
}
const hp = (state, host) => host.get(state).vitality.health.hp;
const hit = (state, target, power, type = "TRUE", source = null) => damage(state, { attackHit: null, source, target, parameters: parameters(power, type) });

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
    for (let tick = 1; tick <= 30; tick++) {
        state = vitality.advance({ ...state, tick }, host);
        state = advanceActions(state);
    }
    approximate(hp(state, host), full * 0.6);
    assert.equal(hp(state, enemy.ref), 10000);
    state = skills.advance({ ...state, tick: 240 }, host);
    assert.equal(resolveCapacity(host.get(state).definition.blocker, host.get(state).blocker), 1);
    assert.equal(vitality.resolveRecoverySpeed(state, host.get(state)), 0);
    for (let tick = 240; tick <= 280; tick++) state = advanceActions({ ...state, tick });
    assert.ok(hp(state, enemy.ref) < 10000);
});
