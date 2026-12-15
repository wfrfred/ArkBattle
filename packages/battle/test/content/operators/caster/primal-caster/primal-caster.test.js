// Contract: [Primal Caster](../../../../../../../docs/content/operators/caster/primal-caster/README.md#分支验收).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/diamante/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/diamante/unit.js";
import { resolve as resolveBlaze } from "../../../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/parameters.js";
import { create as createBlaze } from "../../../../../dist/content/operators/caster/primal-caster/blaze-the-igniting-spark/unit.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { finish, ref, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { elemental, attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndRequest, advanceUntil, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const profile = {elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null};

test("PRI-X multiplies elemental HP damage during recovery from a different element", () => {
    const config = resolve({ ...profile, module: {id:"uniequip_002_kaitou", level:1}}, tables);
    const source = placeOperator(battle(), create(config), [1,1]);
    const victim = target(source.state, [3,1], {elemental: elemental(enemyBursts)});
    const request = {
        source: null, target: victim.ref, attackType: "NONE", applyWay: "NONE",
        nature: "DAMAGE", parameters: {type: "NEURAL", power: 1000}
    };
    const injured = ep.deal(victim.state, request);
    const hit = damage(injured.state, {attackHit: null,source: source.ref, target: victim.ref, parameters: parameters(200, "ELEMENTAL")});
    near(hit.value.application.hpLoss, 200*1.1);
});

test("PRI-Y adds natural SP recovery once while any eligible burst target remains in range", () => {
    const config = resolveBlaze({ ...profile, level: 90, module: { id: "uniequip_003_blaze2", level: 1 } }, tables);
    const host = placeOperator(battle(), createBlaze(config), [1, 1]);
    const first = target(host.state, [2, 1], { elemental: elemental(enemyBursts) });
    const second = target(first.state, [3, 1], { elemental: elemental(enemyBursts) });
    const burst = (state, target, type) => ep.deal(state, {
        source: null, target, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type, power: 1000 },
    }).state;
    const recovery = state => resolveRecoverySpeed(state, host.ref.get(state));
    const both = burst(burst(second.state, first.ref, "BURN"), second.ref, "NEURAL");
    near(recovery(both), 1.2);
    const one = update(both, first.ref, setPosition([8, 1]));
    near(recovery(one), 1.2);
    near(recovery(update(one, second.ref, setPosition([9, 1]))), 1);
});

test("damage-derived EP uses the settled arts damage value and ends with the attack mode", () => {
    const config = resolve(profile, tables);
    const source = placeOperator(battle(), create(config), [1,1]);
    const victim = target(source.state, [2,1], {
        elemental: elemental(enemyBursts),
        vitality: vitality(10000, {resistance: attribute(50,0,100)}),
    });
    const active = chargeAndRequest(victim.state, source.ref, 100);
    const state = advanceUntil(active, value =>
        value.events.some(event => event.type === "ELEMENTAL_INJURY" && event.targetUnitId === victim.ref.id), 60);
    const events = state.events.filter(event => event.targetUnitId === victim.ref.id);
    assert.deepEqual(events.filter(event => ["DAMAGE", "ELEMENTAL_INJURY"].includes(event.type)).map(event => event.type), ["DAMAGE", "ELEMENTAL_INJURY"]);
    const hp = events.find(event => event.type === "DAMAGE");
    const injury = events.find(event => event.type === "ELEMENTAL_INJURY");
    near(hp.amount, config.attributes.attack * (1 + config.skill.attack) * 0.5);
    assert.equal(injury.elementType, "NECROSIS");
    near(injury.amount, hp.amount*config.skill.epRatio);

    const ended = finish(state, ref(source.ref.get(state).skill.activation));
    const ordinary = advanceUntil(ended, current =>
        current.events.some(event => event.type === "DAMAGE" && event.damageType === "ARTS" && event.targetUnitId === victim.ref.id), 60);
    const ordinaryEvents = ordinary.events.filter(event => event.targetUnitId === victim.ref.id);
    assert.ok(!ordinaryEvents.some(event => event.type === "ELEMENTAL_INJURY"));
});
