// Contract: [Flinger](../../../../../docs/content/operators/sniper/flinger/greyy-the-lightningbearer.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/unit.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("BOM-X adds a second aftershock to the later independent splash at the arrival position",()=>{
    const config=resolve({elite:2,level:80,potential:1,trust:100,skillIndex:0,skillLevel:10,module:{id:"uniequip_002_greyy2",level:1}},tables);
    const source=placeOperator(battle(),create(config),[1,1]);
    const initial=target(source.state,[2,1]);
    let state=advanceUntil(initial.state,value=>value.events.some(event=>event.type==="DAMAGE"),60);
    const main=state.events.filter(event=>event.type==="DAMAGE");
    assert.deepEqual(main.map(event=>event.targetUnitId),[initial.ref.id]);
    near(main[0].amount,config.attributes.attack);
    state=remove(state,initial.ref,{reason:"SCRIPT"});
    const newcomer=target(state,[2,1]);
    const air=target(newcomer.state,[2,1],{layer:{type:"AIR"}});
    state=advanceUntil(air.state,value=>value.events.some(event=>event.type==="DAMAGE"),10);
    const after=state.events.filter(event=>event.type==="DAMAGE");
    assert.deepEqual(after.map(event=>event.targetUnitId),[newcomer.ref.id,newcomer.ref.id]);
    for(const event of after) near(event.amount,config.attributes.attack*config.aftershocks.scale);
    assert.equal(air.ref.get(state).vitality.health.hp,10000);
    assert.equal(after[0].tick-main[0].tick,5);
});
