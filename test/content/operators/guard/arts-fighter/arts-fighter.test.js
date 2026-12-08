// Contract: [Content](../../../../../docs/content/operators/guard/arts-fighter/mousse.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";

const profile = {elite: 2, level: 70, potential: 5, trust: 100, module: {id: "uniequip_002_frncat", level: 1}, skillIndex: 0, skillLevel: 10};
function setup() {
    const actor = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(resolve(profile, tables)), [0, 0]);
    const enemy = target(actor.state, [0.5, 0], { blockable: { volume: 1, restrictions: [] } });
    return {state: enemy.state, host: actor.ref, enemy: enemy.ref};
}

test("AFT-X attack speed follows actual block acquisition and release", () => {
    const {host, enemy, state: initial} = setup();
    let state = initial;
    assert.equal(actions.resolveSpeed(host.get(state)), 108);
    state = blocking.acquire(state, host, enemy);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = blocking.release(state, blocking.relations(state));
    assert.equal(actions.resolveSpeed(host.get(state)), 108);
});
