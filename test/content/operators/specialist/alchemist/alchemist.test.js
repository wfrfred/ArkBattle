// Contract: [锡人·炼金师分支](../../../../../docs/content/operators/specialist/alchemist/tin-man.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { target, placeOperator, advanceUntil, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import { launch } from "../../../../../dist/content/operators/specialist/alchemist/alchemy-unit.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";

test("ALC-X counts any allied alchemy unit including flight, once, and ends with the last unit", () => {
    const p = resolve({elite:2, level:80, potential:1, trust:100, skillIndex:1, skillLevel:10,
        module:{id:"uniequip_002_tinman",level:1}}, tables);
    const tinman = placeOperator(battle(), create(p), [0,0]);
    const other = target(tinman.state, [0,2], {side:{value:"ALLY"}});
    const throwUnit = launch({id:"alchemy-unit",speed:3,durationTicks:30,radius:1,affectsAllies:false},
        state=>({state,value:[]}));
    const base = resolveRecoverySpeed(other.state,tinman.ref.get(other.state));
    const one = throwUnit(other.state,other.ref,[1,2],100);
    const two = throwUnit(one.state,other.ref,[2,2],100);
    near(resolveRecoverySpeed(two.state,tinman.ref.get(two.state)),base+p.moduleRecovery);
    let state = remove(two.state,other.ref,{reason:"RETREAT"});
    assert.ok(one.value.get(state) && two.value.get(state));
    state = advanceUntil(state,s=>one.value.get(s)===undefined,100);
    assert.ok(two.value.get(state));
    near(resolveRecoverySpeed(state,tinman.ref.get(state)),base+p.moduleRecovery);
    state = advanceUntil(state,s=>two.value.get(s)===undefined,100);
    near(resolveRecoverySpeed(state,tinman.ref.get(state)),base);
});
