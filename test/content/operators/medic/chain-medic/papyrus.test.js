// Contract: [Papyrus](../../../../../docs/content/operators/medic/chain-medic/papyrus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { vitality } from "../../../../helpers/attribute.js";
import { target, placeOperator, advanceTo, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/medic/chain-medic/papyrus/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/chain-medic/papyrus/unit.js";
import { attachment } from "../../../../../dist/content/operators/medic/chain-medic/papyrus/talent.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isBarrier, barrier } from "../../../../../dist/core/effects/protection/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";

const configuration = { elite:2,level:80,potential:1,trust:100,skillIndex:0,skillLevel:10,module:{id:"uniequip_002_papyrs",level:3} };
const ally = (state,position,maxHp=10000,profession={base:"GUARD",sub:"FIGHTER",extra:[]}) =>
    target(state,position,{side:{value:"ALLY"},vitality:vitality(maxHp),profession});
const hit = (state,receiver,amount) => {
    const request = damage.createRequest({attackHit: null,source:null,target:receiver,parameters:{type:"TRUE",attack:{power:amount}},applyWay:"NONE"});
    return damage.applyDamage(request,damage.calculateDamage(state,request,null),null).state;
};
const shield = (state,receiver) => {
    const parent = effects.forHost(state,receiver).find(effect=>effect.definition.id==="papyrus/healing-barrier");
    return parent === undefined ? null : effects.componentsOf(state,effects.ref(parent)).filter(isBarrier).find(()=>true)?.state.amount ?? 0;
};

test("Charged replacement scales healing and barrier separately; full-HP recipient also receives the barrier",()=>{
    const p = resolve(configuration,tables);
    const host = placeOperator(battle(),create(p),[1,1]);
    const primary = ally(host.state,[3,1]);
    const bridge = ally(primary.state,[4,2]);
    const token = ally(bridge.state,[5,2],10000,{base:"TOKEN",sub:null,extra:[]});
    let state = hit(hit(token.state,primary.ref,4000),token.ref,4000);
    state = skills.modify(state,host.ref,p.skill.cost,false).state;
    state = advanceUntil(state,current=>current.events.some(event=>event.type==="HEAL"),90);
    const healing = state.events.filter(event=>event.type==="HEAL");
    assert.deepEqual(healing.map(event=>event.targetUnitId),[primary.ref.id,bridge.ref.id,token.ref.id]);
    near(healing[0].amount,p.attributes.attack*p.skill.healingScale);
    near(healing[2].amount,healing[0].amount*p.chain.jumpMultiplier**2);
    const amount=p.attributes.attack*p.talent.scale*p.skill.shieldScale;
    near(shield(state,primary.ref),amount);
    near(shield(state,bridge.ref),amount);
    assert.equal(shield(state,token.ref),null);
});

test("A weaker later healing barrier retains the remaining amount and refreshes itself only, across sources",()=>{
    const p = resolve(configuration,tables);
    const strong = placeOperator(battle(),create(p),[0,0]);
    const weak = placeOperator(strong.state,create(p),[0,2]);
    const receiver = ally(weak.state,[6,1]);
    const apply = attachment(p.talent,p.skill.shieldScale);
    let state = apply(receiver.state,strong.ref,receiver.ref,1000);
    const first = shield(state,receiver.ref);
    state = hit(state,receiver.ref,50);
    const remaining = first-50;
    near(shield(state,receiver.ref),remaining);
    const separate = effects.install(state,receiver.ref,barrier(33),{source:null,scopes:[],enabled:true,resistable:false,durable:false,expiration:{type:"INFINITE"}});
    state = advanceTo(separate.state,100);
    state = attachment(p.talent,1)(state,weak.ref,receiver.ref,100);
    near(shield(state,receiver.ref),remaining);
    near(separate.value.get(state).state.amount,33);
    const parent = effects.forHost(state,receiver.ref).find(effect=>effect.definition.id==="papyrus/healing-barrier");
    assert.equal(parent.source,weak.ref);
    assert.equal(parent.expiration.remaining,p.talent.durationTicks);
});

test("Focused skill needs a viable anchor, selects full-HP highest max HP, adds a hop and ends on anchor departure",()=>{
    const p = resolve({...configuration,skillIndex:1},tables);
    const host = placeOperator(battle(),create(p),[1,1]);
    const airborne = target(host.state,[1,1],{side:{value:"ALLY"},layer:{type:"AIR"},vitality:vitality(30000)});
    const refused = chargeAndActivate(airborne.state,host.ref,p.skill.cost);
    assert.equal(refused.value,null);
    const anchor = ally(refused.state,[3,1],20000);
    const injured = ally(anchor.state,[3,2]);
    const next = ally(injured.state,[4,2]);
    const last = ally(next.state,[5,2]);
    let state = hit(hit(hit(last.state,injured.ref,4000),next.ref,3000),last.ref,3000);
    const active = skills.activate(state,skills.ref(host.ref.get(state).skill),null);
    assert.ok(active.value);
    state = advanceUntil(active.state,current=>current.events.some(event=>event.type==="HEAL"),100);
    const healing = state.events.filter(event=>event.type==="HEAL");
    assert.deepEqual(healing.map(event=>event.targetUnitId),[anchor.ref.id,injured.ref.id,next.ref.id,last.ref.id]);
    near(resolveAttack(state,host.ref.get(state)),p.attributes.attack*(1+p.skill.attack));
    state = remove(state,anchor.ref,{reason:"RETREAT"});
    assert.equal(active.value.get(state),undefined);
    near(resolveAttack(state,host.ref.get(state)),p.attributes.attack);
});
