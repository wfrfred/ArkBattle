// Contract: [Mousse](../../../../../docs/content/operators/guard/arts-fighter/mousse.md), [Astesia](../../../../../docs/content/operators/guard/arts-fighter/astesia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import { resolve as resolveAstesia } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/parameters.js";
import { create as createAstesia } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/unit.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../../helpers/battle.js";
import { near, placeOperator, target } from "../../../../helpers/scenario.js";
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

test("AFT-Y grants arts fragility to actual blockees from any source, and cleans it up on release and retreat", () => {
    const parameters = resolveAstesia({...profile, module: { id: "uniequip_002_astesi", level: 1 }}, tables);
    const actor = placeOperator(battle([], {siteCondition: normalSite}), createAstesia(parameters), [1, 1]);
    const ally = placeOperator(actor.state, create(resolve({...profile, module: null}, tables)), [2, 2]);
    const enemy = target(ally.state, [1.5, 1], {blockable: {volume: 1, restrictions: []}});
    let state = enemy.state;
    const strike = expected => {
        const hit = damage(state, { attackHit: null,source: ally.ref, target: enemy.ref, parameters: damageParameters(100, "ARTS")});
        near(hit.value.application.hpLoss, expected);
        state = hit.state;
    };
    const boosted = 100 * (1 + parameters.fragile);

    strike(100);
    state = blocking.acquire(state, actor.ref, enemy.ref);
    strike(boosted);
    state = blocking.release(state, blocking.relations(state, actor.ref));
    strike(100);
    state = blocking.acquire(state, actor.ref, enemy.ref);
    state = remove(state, actor.ref, { reason: "RETREAT" });
    strike(100);
});
