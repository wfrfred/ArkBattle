// Contract: [旅骨](../../../../../docs/content/operators/specialist/alchemist/homebound.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { attribute } from "../../../../helpers/attribute.js";
import { target, placeOperator, advanceTo, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/alchemist/homebound/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/alchemist/homebound/unit.js";
import { resolveAttack, resolveHitRate } from "../../../../../dist/core/unit/capability/offense/index.js";
import { shiftable } from "../../../../../dist/core/unit/capability/shifting/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const config = { elite:2, level:80, potential:1, trust:100, skillIndex:0, skillLevel:10, module:null };
const fields = state => [...projectiles.all(state)].filter(p=>p.definition.alchemyUnit===true&&p.state.phase==="FIELD");
const hp = (state, receiver) => receiver.get(state).vitality.health.hp;
const speed = (state, receiver) => {
    const unit = receiver.get(state);
    return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
};
function rates(state, receiver, expected) {
    near(resolveHitRate(state,receiver.get(state),"PHYSICAL"),expected);
    near(resolveHitRate(state,receiver.get(state),"ARTS"),expected);
}
function weightedTarget(state, position, mass) {
    return target(state,position,{
        locomotion:{speed:attribute(1),halfBodyWidth:0.1,steeringParameters:{steeringFactor:1,maxSteeringForce:1}},
        shiftable:{massLevel:attribute(mass),restrictions:[],body:{shape:{type:"CIRCLE",offset:[0,0],radius:0.1},mass:1,frictionFactor:0}},
    },{locomotion:{mode:"WALK"}});
}
const raiseWeight = (state,receiver) => update(state,receiver,shiftable.setMassLevelContribution({
    id:"weight",group:null,value:[modifier({addition:1})],
}));
const dropWeight = (state,receiver) => update(state,receiver,shiftable.removeMassLevelContribution("weight"));

test("S1 spends one manual charge, independently slows and deals cached BUFF damage after retreat", () => {
    const p = resolve(config,tables);
    const homebound = placeOperator(battle(),create(p),[1,1]);
    const enemy = weightedTarget(homebound.state,[3,1],2);
    const charged = chargeAndActivate(enemy.state, homebound.ref, p.skill.cost*2);
    assert.ok(charged.value);
    let state = advanceUntil(charged.state,s=>fields(s).length===1,90);
    assert.ok(homebound.ref.get(state).skill.activation!==null);
    const power = resolveAttack(state,homebound.ref.get(state))*p.skill.damageScale;
    assert.equal(homebound.ref.get(state).skill.sp.value,p.skill.cost);
    const contactTick = state.tick;
    state = advanceUntil(state,s=>homebound.ref.get(s).skill.activation===null,90);
    assert.ok(skills.canActivate(state,skills.ref(homebound.ref.get(state).skill),null));
    state = remove(state,homebound.ref,{reason:"RETREAT"});
    near(speed(state,enemy.ref),0.5);
    const before = hp(state,enemy.ref);
    state = advanceTo(state,contactTick+26);
    near(hp(state,enemy.ref),before);
    state = advanceTo(state,state.tick+1);
    near(before-hp(state,enemy.ref),power);
    state = advanceTo(state,state.tick+30);
    near(before-hp(state,enemy.ref),2*power);
});

test("T1 chooses the greatest live weight-dependent penalty and preserves the other field's candidate", () => {
    const a = resolve(config,tables);
    const b = resolve({...config,module:{id:"uniequip_002_hbound",level:3}},tables);
    const weak = placeOperator(battle(),create(a),[1,1]);
    const strong = placeOperator(weak.state,create(b),[1,2]);
    const enemy = weightedTarget(strong.state,[2,1],2);
    const chargedA = chargeAndActivate(enemy.state,weak.ref,a.skill.cost);
    const chargedB = chargeAndActivate(chargedA.state,strong.ref,b.skill.cost);
    let state = advanceUntil(chargedB.state,s=>fields(s).length===2,90);
    rates(state,enemy.ref,1-b.talent.light);
    near(speed(state,enemy.ref),0.25);
    state = remove(remove(state,weak.ref,{reason:"RETREAT"}),strong.ref,{reason:"RETREAT"});
    state = advanceTo(raiseWeight(state,enemy.ref),state.tick+3);
    rates(state,enemy.ref,1-b.talent.heavy);
    const winner = fields(state).find(p=>p.state.source===strong.ref);
    state = projectiles.remove(state,projectiles.ref(winner),"ELIMINATED");
    rates(state,enemy.ref,1-a.talent.heavy);
    near(speed(state,enemy.ref),0.5);
    state = advanceTo(dropWeight(state,enemy.ref),state.tick+3);
    rates(state,enemy.ref,1-a.talent.light);
    state = projectiles.remove(state,projectiles.ref(fields(state)[0]),"ELIMINATED");
    rates(state,enemy.ref,1);
    near(speed(state,enemy.ref),1);
});

test("S2's additional heavy damage has a new clock without changing the base DOT", () => {
    const p = resolve({...config,skillIndex:1},tables);
    const homebound = placeOperator(battle(),create(p),[1,1]);
    const enemy = weightedTarget(homebound.state,[3,1],2);
    let state = advanceUntil(chargeAndActivate(enemy.state,homebound.ref,p.skill.cost).state,s=>fields(s).length===1,90);
    const tick = state.tick;
    const attack = fields(state)[0].state.attack;
    state = remove(state,homebound.ref,{reason:"RETREAT"});
    const before = hp(state,enemy.ref);
    near(speed(state,enemy.ref),1);
    state = advanceTo(state,tick+3);
    state = advanceTo(raiseWeight(state,enemy.ref),tick+6);
    near(speed(state,enemy.ref),0.3);
    state = advanceTo(state,tick+27);
    near(before-hp(state,enemy.ref),attack*0.2);
    state = advanceTo(state,tick+33);
    near(before-hp(state,enemy.ref),attack*2);
    state = advanceTo(dropWeight(state,enemy.ref),tick+36);
    near(speed(state,enemy.ref),1);
    state = advanceTo(state,tick+57);
    near(before-hp(state,enemy.ref),attack*2.2);
    state = advanceTo(state,tick+63);
    near(before-hp(state,enemy.ref),attack*2.2);
    state = advanceTo(state,tick+66);
    state = advanceTo(raiseWeight(state,enemy.ref),tick+69);
    near(speed(state,enemy.ref),0.3);
    state = advanceTo(state,tick+87);
    near(before-hp(state,enemy.ref),attack*2.4);
    state = advanceTo(state,tick+95);
    near(before-hp(state,enemy.ref),attack*2.4);
    state = advanceTo(state,tick+96);
    near(before-hp(state,enemy.ref),attack*4.2);
});
