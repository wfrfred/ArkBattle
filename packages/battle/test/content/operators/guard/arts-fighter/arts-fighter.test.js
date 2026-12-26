// Contract: [术战者](../../../../../../../docs/content/operators/guard/arts-fighter/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import { resolve as resolveAstesia } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/parameters.js";
import { create as createAstesia } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/unit.js";
import { resolve as resolveVina, tokenId } from "../../../../../dist/content/operators/guard/arts-fighter/vina-victoria/parameters.js";
import { create as createVina } from "../../../../../dist/content/operators/guard/arts-fighter/vina-victoria/unit.js";
import { all, ref, remove } from "../../../../../dist/core/unit/index.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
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

test("AFT-Y general fragility follows blocks by Vina and her Golden Vows", () => {
    const config = resolveVina({ ...profile, level: 90, skillIndex: 2, module: { id: "uniequip_003_siege2", level: 1 } }, tables);
    const host = placeOperator(battle(), createVina(config), [1, 1]);
    const charged = chargeAndRequest(host.state, host.ref, config.skill.sp.cost.default);
    const vow = state => all(state).find(unit => unit.definition.id === tokenId && unit.position[0] === 2 && unit.position[1] === 1);
    const active = advanceUntil(charged, state => vow(state) !== undefined, 20);
    const enemy = target(active, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const loss = state => damage(state, {
        attackHit: null, source: null, target: enemy.ref, parameters: damageParameters(100, "TRUE"),
    }).value.application.hpLoss;

    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    near(loss(state), 110);
    state = blocking.release(state, blocking.relations(state, host.ref));
    near(loss(state), 100);
    state = blocking.acquire(state, ref(vow(state)), enemy.ref);
    near(loss(state), 110);
});
