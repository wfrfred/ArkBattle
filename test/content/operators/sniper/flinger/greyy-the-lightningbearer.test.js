// Contract: [Greyy the Lightningbearer](../../../../../docs/content/operators/sniper/flinger/greyy-the-lightningbearer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/unit.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, advanceTo, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile={elite:2,level:80,potential:1,trust:100,skillIndex:0,skillLevel:10,module:null};

function targetHits(state,ref){
    return state.events.filter(event=>event.type==="DAMAGE"&&event.targetUnitId===ref.id);
}
test("talent rolls per impacted enemy before its BOM-X talent damage multiplier is evaluated",()=>{
    const config=resolve({...profile,module:{id:"uniequip_002_greyy2",level:3}},tables);
    const source=placeOperator(battle([], {rngState:8}),create(config),[1,1]);
    const first=target(source.state,[2,1]);
    const second=target(first.state,[2,1.3]);
    const state=advanceUntil(second.state,current=>targetHits(current,first.ref).length>0,60);
    assert.ok(forHost(state,first.ref).some(effect=>effect.definition===sluggish));
    assert.ok(!forHost(state,second.ref).some(effect=>effect.definition===sluggish));
    near(targetHits(state,first.ref)[0].amount,config.attributes.attack*config.sluggishScale);
    near(targetHits(state,second.ref)[0].amount,config.attributes.attack);
});

test("S2 finishes independently from the stationary orb, with an immediate arrival pulse and repeated current area queries after retreat",()=>{
    const config=resolve({...profile,skillIndex:1},tables);
    const source=placeOperator(battle(),create(config),[1,1]);
    const primary=target(source.state,[3,1]);
    let state=chargeAndRequest(primary.state,source.ref,100);
    state=advanceUntil(state,current=>targetHits(current,primary.ref).some(event=>event.damageType==="ARTS"),70);
    const arrival=targetHits(state,primary.ref)[0].tick;
    near(targetHits(state,primary.ref)[0].amount,config.attributes.attack*config.skill.scale);
    const orb=projectiles.all(state).find(projectile=>projectile.definition.id==="projectile_chr_greyy2_s2");
    assert.ok(orb);
    state=advanceUntil(state,current=>source.ref.get(current).skill.activation===null,25);
    state=remove(state,source.ref,{reason:"RETREAT"});
    state=remove(state,primary.ref,{reason:"SCRIPT"});
    const next=target(state,[3,1]);
    const air=target(next.state,[3,1],{layer:{type:"AIR"}});
    state=advanceUntil(air.state,current=>targetHits(current,next.ref).length>0,config.skill.intervalTicks);
    const repeat=targetHits(state,next.ref);
    near(repeat[0].amount,config.attributes.attack*config.skill.scale);
    assert.equal(repeat[0].tick-arrival,config.skill.intervalTicks);
    assert.equal(targetHits(state,air.ref).length,0);
    state=advanceTo(state,arrival+config.skill.durationTicks+1);
    assert.ok(!projectiles.all(state).some(projectile=>projectile.definition.id==="projectile_chr_greyy2_s2"));
});

test("S2 refunds the paid charge when release-time selection finds no target",()=>{
    const config=resolve({...profile,skillIndex:1},tables);
    const source=placeOperator(battle(),create(config),[1,1]);
    const primary=target(source.state,[2,1]);
    let state=chargeAndRequest(primary.state,source.ref,config.skill.cost);
    state=advanceUntil(state,current=>source.ref.get(current).skill.activation!==null,4);
    assert.equal(source.ref.get(state).skill.sp.value,0);
    state=remove(state,primary.ref,{reason:"SCRIPT"});
    state=advanceUntil(state,current=>source.ref.get(current).skill.activation===null,40);
    assert.equal(source.ref.get(state).skill.sp.value,config.skill.cost);
    assert.ok(!projectiles.all(state).some(projectile=>projectile.definition.id==="projectile_chr_greyy2_s2"));
});
