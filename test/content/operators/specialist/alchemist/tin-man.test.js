// Contract: [锡人](../../../../../docs/content/operators/specialist/alchemist/tin-man.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { target, placeOperator, advanceTo, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";

const config = {elite:2, level:80, potential:1, trust:100, skillIndex:0, skillLevel:10,
    module:{id:"uniequip_002_tinman",level:3}};
const field = state => projectiles.all(state).find(p=>p.definition.alchemyUnit===true);
const relocate = (state, ref, position) => update(update(state,ref,disappear()),ref,appear(position));
function hit(state, receiver, attackType, amount) {
    const request = damage.createRequest({attackHit:null,source:null,target:receiver,attackType,applyWay:"NONE",
        parameters:{type:"TRUE",attack:{power:amount}}});
    return damage.applyDamage(request,damage.calculateDamage(state,request,null),null).state;
}

test("S1 contact installs independent damage and weaken; after source retreat the cached output persists and contact loss ends it", () => {
    const p = resolve(config,tables);
    const tinman = placeOperator(battle(),create(p),[1,1]);
    const enemy = target(tinman.state,[2,1]);
    let state = skills.modify(enemy.state,tinman.ref,p.skill.cost,false).state;
    state = advanceUntil(state,s=>field(s)!==undefined,90);
    const power = resolveAttack(state,tinman.ref.get(state));
    const shot = projectiles.ref(field(state));
    state = remove(state,tinman.ref,{reason:"RETREAT"});
    state = advanceUntil(state,s=>shot.get(s)?.state.phase==="FIELD",90);
    near(resolveAttack(state,enemy.ref.get(state)),10*(1-p.skill.weaken));
    const before = enemy.ref.get(state).vitality.health.hp;
    state = advanceUntil(state,s=>enemy.ref.get(s).vitality.health.hp<before,40);
    near(before-enemy.ref.get(state).vitality.health.hp,power*p.skill.damageScale*p.talent);
    state = relocate(state,enemy.ref,[6,1]);
    state = advanceTo(state,state.tick+2);
    near(resolveAttack(state,enemy.ref.get(state)),10);
    const hp = enemy.ref.get(state).vitality.health.hp;
    state = advanceTo(state,state.tick+60);
    near(enemy.ref.get(state).vitality.health.hp,hp);
});

test("Second talent scales BUFF damage only, from any source, in its own alchemy unit", () => {
    const p = resolve({...config,skillIndex:1},tables);
    const tinman = placeOperator(battle(), create(p), [1,1]);
    const enemy = target(tinman.state,[2,1]);
    let state = chargeAndActivate(enemy.state,tinman.ref,p.skill.cost).state;
    state = advanceUntil(state,s=>field(s)?.state.phase==="FIELD",100);
    near(resolveAttack(state,enemy.ref.get(state)),10);
    const hp = enemy.ref.get(state).vitality.health.hp;
    state = hit(state,enemy.ref,"NORMAL",100);
    near(hp-enemy.ref.get(state).vitality.health.hp,100);
    state = hit(state,enemy.ref,"BUFF",100);
    near(hp-enemy.ref.get(state).vitality.health.hp,100*(1+p.talent));
    state = relocate(state,enemy.ref,[6,1]);
    state = advanceTo(state,state.tick+2);
    const before = enemy.ref.get(state).vitality.health.hp;
    state = hit(state,enemy.ref,"BUFF",100);
    near(before-enemy.ref.get(state).vitality.health.hp,100);
});

test("S2 can throw without enemies, and overlapping units grant additive regeneration even to heal-free allies", () => {
    const p = resolve({...config,skillIndex:1},tables);
    const tinman = placeOperator(battle(), create(p), [1,1]);
    const ally = target(tinman.state,[3,1],{side:{value:"ALLY"}});
    let state = hit(ally.state,ally.ref,"NORMAL",1000);
    state = install(state,ally.ref,healFree,{source:null,scopes:[],resistable:false,durable:false,
        expiration:{type:"INFINITE"},enabled:true}).state;
    const charged = chargeAndActivate(state,tinman.ref,p.skill.cost*2);
    assert.ok(charged.value);
    state = advanceUntil(charged.state,s=>field(s)?.state.phase==="FIELD",120);
    const first = field(state);
    assert.deepEqual(first.position,[3,1]);
    const amount = p.attributes.attack*p.skill.recoveryRatio;
    near(resolveRecoverySpeed(state,ally.ref.get(state)),amount);
    state = advanceUntil(state,s=>tinman.ref.get(s).skill.activation===null,100);
    const second = skills.activate(state,skills.ref(tinman.ref.get(state).skill),null);
    assert.ok(second.value);
    state = advanceUntil(second.state,s=>[...projectiles.all(s)].filter(p=>p.definition.alchemyUnit===true&&p.state.phase==="FIELD").length===2,120);
    near(resolveRecoverySpeed(state,ally.ref.get(state)),2*amount);
    const before = ally.ref.get(state).vitality.health.hp;
    state = advanceTo(state,state.tick+30);
    near(ally.ref.get(state).vitality.health.hp-before,2*amount);
    state = projectiles.remove(state,projectiles.ref(first),"ELIMINATED");
    near(resolveRecoverySpeed(state,ally.ref.get(state)),amount);
    state = projectiles.remove(state,projectiles.ref(field(state)),"ELIMINATED");
    near(resolveRecoverySpeed(state,ally.ref.get(state)),0);
});
