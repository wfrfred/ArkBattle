// Contract: [Sideroca](../../../../../docs/content/operators/guard/arts-fighter/sideroca.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/sideroca/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/sideroca/unit.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveResistance, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { vitality } from "../../../../helpers/attribute.js";

const base = {elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 0, skillLevel: 10, module: null};

test("Sideroca gains permanent speed and ordinary resistance only after her own attributed enemy kills", () => {
    const parameters = resolve({...base, module: { id: "uniequip_002_sidero", level: 3 }}, tables);
    const definition = create(parameters);
    const host = placeOperator(battle(), definition, [1, 1]);
    const {kills, speed, resistance} = parameters.talent;
    const attributes = parameters.attributes;

    function kill(state, killer) {
        const enemy = target(state, [5, 1], { vitality: vitality(10) });
        return damage(enemy.state, { attackHit: null,source: killer, target: enemy.ref, parameters: damageParameters(100, "TRUE")}).state;
    }

    let state = kill(host.state, null);
    for (let i = 1; i < kills; i++) state = kill(state, host.ref);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed);
    assert.equal(resolveResistance(state, host.ref, stun).ordinary, null);

    state = kill(state, host.ref);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed + speed);
    assert.equal(resolveResistance(state, host.ref, stun).ordinary, resistance);
    state = kill(state, host.ref);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed + speed);
    state = remove(state, host.ref, { reason: "RETREAT" });
    const redeployed = placeOperator(state, definition, [1, 1]);
    assert.equal(resolveSpeed(redeployed.ref.get(redeployed.state)), attributes.attackSpeed);
    assert.equal(resolveResistance(redeployed.state, redeployed.ref, stun).ordinary, null);
});

test("Sideroca S2 cancels the old attack, shortens range, and regenerates HP from her max HP", () => {
    const parameters = resolve({...base, skillIndex: 1}, tables);
    const host = placeOperator(battle(), create(parameters), [1, 1]);
    const front = target(host.state, [2, 1]);
    const maxHp = parameters.attributes.maxHp;
    let state = applyAdjustment(front.state, { source: null, killer: null, target: host.ref, delta: -maxHp / 2 }).state;
    state = advanceTo(state, state.tick + 1);
    const activated = chargeAndActivate(state, host.ref, parameters.skill.cost);
    state = advanceTo(activated.state, activated.state.tick + 30);
    near(host.ref.get(state).vitality.health.hp, maxHp * (0.5 + parameters.skill.recovery));
    assert.equal(front.ref.get(state).vitality.health.hp, 10000);

    const sameTile = target(state, [1, 1]);
    state = advanceUntil(sameTile.state, current => sameTile.ref.get(current).vitality.health.hp < 10000, 40);
    assert.equal(front.ref.get(state).vitality.health.hp, 10000);
    state = finish(state, activated.value);
    assert.deepEqual(host.ref.get(state).range.tiles, parameters.range);
});
