// Contract: [Content](../../../../../../../docs/content/operators/guard/arts-fighter/mousse.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";

const profile = {elite: 2, level: 70, potential: 5, trust: 100, module: {id: "uniequip_002_frncat", level: 3}, skillIndex: 0, skillLevel: 10};
function setup() {
    const actor = placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(resolve(profile, tables)), [0, 0]);
    const enemy = target(actor.state, [1, 0], { blockable: { volume: 1, restrictions: [] } });
    return {state: enemy.state, host: actor.ref, enemy: enemy.ref};
}
function observeAttack(state) {
    const events = [];
    while (state.tick < 33) {
        state = step(state, []);
        events.push(...state.events);
    }
    return {state, events};
}

test("Mousse's double strike uses one attack with two complete outputs and two SP gains", () => {
    const { host, enemy, state: initial } = setup();
    const {state, events} = observeAttack(initial);
    const hits = events.filter(event => event.type === "DAMAGE");
    assert.equal(events.filter(event => isContentEvent(event, attackStarted)).length, 1);
    assert.equal(hits.length, 2);
    assert.ok(hits[0].tick < hits[1].tick);
    assert.ok(hits.every(hit => hit.targetUnitId === enemy.id && hit.amount === resolve(profile, tables).attributes.attack));
    assert.equal(host.get(state).skill.sp.value, 2);
});

test("Mousse S1 pays once for the whole double strike and its debuff outlasts the source", () => {
    const { host, enemy, state: initial } = setup();
    let state = skills.modify(initial, host, 4, false).state;
    const observed = observeAttack(state);
    state = observed.state;
    const hits = observed.events.filter(event => event.type === "DAMAGE");
    assert.deepEqual(hits.map(hit => hit.amount), Array(2).fill(resolve(profile, tables).attributes.attack * 1.75));
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(observed.events.some(event => event.type === "SKILL_ACTIVATED" || event.type === "SKILL_ENDED"), false);
    assert.equal(resolveAttack(state, enemy.get(state)), 6);
    state = remove(state, host, { reason: "RETREAT" });
    state = advanceTo(state, hits[0].tick + 151);
    assert.equal(resolveAttack(state, enemy.get(state)), 6);
    state = advanceTo(state, hits[1].tick + 151);
    assert.equal(resolveAttack(state, enemy.get(state)), 10);
});
