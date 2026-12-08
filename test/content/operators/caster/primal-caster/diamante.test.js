// Contract: [Diamante](../../../../../docs/content/operators/caster/primal-caster/diamante.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/primal-caster/diamante/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/primal-caster/diamante/unit.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { reduceDuration, getRecovery } from "../../../../../dist/core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { elemental } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndRequest, advanceUntil, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = {elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null};

function injure(state, target, power, type = "NECROSIS") {
    const request = { source: null, target, attackType:"NONE", applyWay:"NONE", nature:"DAMAGE", parameters:{type,power} };
    return ep.applyDamage(request,ep.calculateDamage(state, request, null),null).state;
}

test("talent grants one current attack bonus for in-range necrosis recovery only", () => {
    const config = resolve(profile,tables);
    const source = placeOperator(battle(),create(config),[1,1]);
    const first = target(source.state,[2,1],{elemental:elemental(enemyBursts)});
    const second = target(first.state,[3,1],{elemental:elemental(enemyBursts)});
    const distant = target(second.state,[6,1],{elemental:elemental(enemyBursts)});
    let state = injure(distant.state,distant.ref,1000);
    near(resolveAttack(state,source.ref.get(state)),config.attributes.attack);
    state = injure(state,first.ref,1000);
    state = injure(state,second.ref,1000);
    const boosted = config.attributes.attack * (1 + config.talent);
    near(resolveAttack(state,source.ref.get(state)),boosted);
    state = reduceDuration(state,first.ref,getRecovery(first.ref.get(state)).durationTicks);
    near(resolveAttack(state,source.ref.get(state)),boosted);
    state = reduceDuration(state,second.ref,getRecovery(second.ref.get(state)).durationTicks);
    near(resolveAttack(state,source.ref.get(state)),config.attributes.attack);
});

test("S1 adds elemental HP damage only if necrosis recovery preceded this hit", () => {
    const config = resolve(profile,tables);
    const source = placeOperator(battle(),create(config),[1,1]);
    const victim = target(source.state,[2,1],{elemental:elemental(enemyBursts)});
    let state = injure(victim.state,victim.ref,950);
    state = chargeAndRequest(state,source.ref,100);
    state = advanceUntil(state,current => getRecovery(victim.ref.get(current)) !== null,60);
    const firstTick = state.tick;
    const firstHit = state.events.filter(event => event.targetUnitId === victim.ref.id && event.type === "DAMAGE");
    assert.deepEqual(firstHit.map(event => event.damageType),["ARTS"]);
    state = advanceUntil(state,current => current.events.some(event =>
        event.targetUnitId === victim.ref.id && event.type === "DAMAGE" && event.damageType === "ARTS" && event.tick >= firstTick), 100);
    const arts = state.events.filter(event => event.targetUnitId === victim.ref.id && event.type === "DAMAGE" && event.damageType === "ARTS").at(-1);
    const hit = state.events.filter(event => event.targetUnitId === victim.ref.id && event.type === "DAMAGE" && event.tick === arts.tick);
    assert.deepEqual(hit.map(event => event.damageType), ["ELEMENTAL","ARTS"]);
    near(hit[0].amount, arts.amount * config.skill.elementalScale);
});

test("S2 launches at two distinct enemies and only the necrosis target receives extra elemental HP damage", () => {
    const config = resolve({...profile,skillIndex:1},tables);
    const source = placeOperator(battle(),create(config),[1,1]);
    const first = target(source.state,[2,1],{elemental:elemental(enemyBursts)});
    const second = target(first.state,[2,1],{elemental:elemental(enemyBursts),layer:{type:"AIR"}});
    let state = injure(second.state,first.ref,1000);
    state = chargeAndRequest(state,source.ref,100);
    state = advanceUntil(state,current => current.events.some(event => event.targetUnitId === second.ref.id && event.type === "DAMAGE"),60);
    const hits = state.events.filter(event => event.type === "DAMAGE");
    assert.deepEqual(hits.filter(event => event.targetUnitId === first.ref.id).map(event=>event.damageType),["ELEMENTAL","ARTS"]);
    assert.deepEqual(hits.filter(event => event.targetUnitId === second.ref.id).map(event=>event.damageType),["ARTS"]);
    near(hits.find(event=>event.targetUnitId===first.ref.id&&event.damageType==="ELEMENTAL").amount,
        resolveAttack(state,source.ref.get(state))*config.skill.elementalScale);
    assert.ok(!state.events.some(event=>event.type==="ELEMENTAL_INJURY" && event.targetUnitId===second.ref.id));
});
