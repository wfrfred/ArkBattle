// Contract: [Ukusik](../../../../../docs/content/operators/medic/chain-medic/ukusik.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/medic/chain-medic/ukusik/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/chain-medic/ukusik/unit.js";
import { advanceTo, advanceUntil, chargeAndActivate, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { ground, setCapacityContribution } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const config = {elite:2,level:80,potential:5,trust:100,skillIndex:0,skillLevel:10,module:{id:"uniequip_002_turdus",level:3}};
const ally = (state, position, overrides = {}) => target(state,position,{side:{value:"ALLY"},...overrides});
const hit = (state, receiver, amount) => {
    const request = damage.createRequest({attackHit: null,source:null,target:receiver,applyWay:"NONE",parameters:{type:"TRUE",attack:{power:amount}}});
    return damage.applyDamage(request,damage.calculateDamage(state,request,null),null).state;
};
const hp = (state, receiver) => receiver.get(state).vitality.health.hp;
const hasEffect = (state, receiver, id) => effects.forHost(state,receiver).some(e => e.definition.id === id);

test("Increased chain capacity counts other recipients, but the caster is a free segment with an independent multiplier", () => {
    const p = resolve(config,tables);
    const host = placeOperator(battle(),create(p),[1,1]);
    const first = ally(host.state,[0,1]);
    const second = ally(first.state,[2,1]);
    const third = ally(second.state,[3,1]);
    const fourth = ally(third.state,[4,1]);
    const fifth = ally(fourth.state,[5,1]);
    let state = fifth.state;
    for (const [r, amount] of [[first.ref,9000],[host.ref,hp(state,host.ref)*0.65],[second.ref,2500],[third.ref,2000],[fourth.ref,1500],[fifth.ref,1000]]) {
        state = hit(state,r,amount);
    }
    state = chargeAndRequest(state,host.ref,p.skill.cost);
    state = advanceUntil(state,current => current.events.some(e => e.type === "HEAL"),100);
    const events = state.events.filter(e => e.type === "HEAL");
    assert.deepEqual(events.map(e=>e.targetUnitId),[first.ref,host.ref,second.ref,third.ref,fourth.ref].map(r=>r.id));
    const a = p.attributes.attack, j = p.chain.jumpMultiplier;
    [a,a*j*p.talent,a*j,a*j*j,a*j*j*j].forEach((amount,i)=>near(events[i].amount,amount));
    assert.equal(resolveSpeed(host.ref.get(state)),p.attributes.attackSpeed+p.skill.speed);
    assert.equal(hp(state,fifth.ref),9000);
});

test("Independent cast loses current HP, then heals and attaches persistent snapshot pulses with conditional camouflage", () => {
    const p = resolve({...config,skillIndex:1},tables);
    const host = placeOperator(battle(),create(p),[1,1]);
    const first = ally(host.state,[0,1]);
    const bridge = ally(first.state,[2,1],{
        blocker:{capacity:1,rule:ground,restrictions:[],calculateOffset:blocking.calculateOffset}
    });
    const last = ally(bridge.state,[3,1]);
    const forbidden = ally(last.state,[4,1]);
    let state = effects.install(forbidden.state,forbidden.ref,healFree,{source:null,scopes:[],enabled:true,resistable:false,durable:false,expiration:{type:"INFINITE"}}).state;
    state = hit(state,host.ref,hp(state,host.ref)*0.2);
    const before = hp(state,host.ref);
    const active = chargeAndActivate(state,host.ref,p.skill.cost);
    assert.ok(active.value);
    state = active.state;
    near(hp(state,host.ref),before*(1-p.skill.hpLossRatio));
    state = advanceTo(state,17);
    assert.equal(hasEffect(state,first.ref,"ukusik/sustained-healing"),false);
    state = hit(state,first.ref,7000);
    state = advanceUntil(state,current=>hasEffect(current,first.ref,"ukusik/sustained-healing"),35);
    const arrival = state.tick;
    assert.deepEqual(state.events.filter(e=>e.type==="HEAL").map(e=>e.targetUnitId),[first.ref,host.ref,bridge.ref,last.ref].map(r=>r.id));
    for (const recipient of [first.ref,host.ref,bridge.ref,last.ref]) {
        assert.ok(hasEffect(state,recipient,"ukusik/sustained-healing"));
    }
    assert.equal(hasEffect(state,forbidden.ref,"ukusik/sustained-healing"),false);
    assert.equal(hasEffect(state,bridge.ref,camouflage.id),false);
    const enemy = target(state,[2.25,1],{blockable:{volume:1,restrictions:[]}});
    state = blocking.acquire(enemy.state,bridge.ref,enemy.ref);
    state = advanceTo(state,arrival+3);
    assert.ok(hasEffect(state,first.ref,camouflage.id));
    assert.equal(hasEffect(state,bridge.ref,camouflage.id),false);
    state = update(state,bridge.ref,setCapacityContribution({id:"test/no-block",group:null,value:[{type:"ZERO"}]}));
    state = advanceTo(state,arrival+6);
    assert.ok(hasEffect(state,bridge.ref,camouflage.id));
    state = update(state,host.ref,setAttackContribution({id:"test/different-attack",group:null,value:[modifier({addition:1000})]}));
    state = hit(state,bridge.ref,2000);
    state = advanceUntil(state,current=>active.value.get(current)===undefined,45);
    assert.equal(active.value.get(state),undefined);
    state = remove(state,host.ref,{reason:"RETREAT"});
    state = effects.install(state,bridge.ref,healFree,{source:null,scopes:[],enabled:true,resistable:false,durable:false,expiration:{type:"INFINITE"}}).state;
    const damaged = hp(state,bridge.ref);
    state = advanceTo(state,arrival+29);
    near(hp(state,bridge.ref),damaged);
    state = advanceTo(state,arrival+30);
    near(hp(state,bridge.ref),damaged+p.attributes.attack*p.skill.pulseScale);
    state = advanceTo(state,arrival+p.skill.durationTicks);
    assert.equal(hasEffect(state,bridge.ref,"ukusik/sustained-healing"),false);
    assert.equal(hasEffect(state,bridge.ref,camouflage.id),false);
});
