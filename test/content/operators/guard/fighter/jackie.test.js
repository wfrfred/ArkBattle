// Contract: [Content](../../../../../docs/content/operators/guard/fighter/jackie.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/fighter/jackie/unit.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndActivate } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";

const profile = {elite: 2, level: 70, potential: 5, trust: 100, module: {id: "uniequip_002_jaksel", level: 3}, skillIndex: 0, skillLevel: 10};
function setup(skillIndex, seed = 0) {
    const actor = placeOperator(battle([], { rows: 1, columns: 32, rngState: seed, siteCondition: normalSite }), create(resolve({ ...profile, skillIndex }, tables)), [0, 0]);
    const enemy = target(actor.state, [1, 0]);
    return { state: enemy.state, host: actor.ref, enemy: enemy.ref };
}

test("Jackie's successful physical evasion refreshes her attack speed without stacking", () => {
    const { state: initial, host, enemy } = setup(0, 27);
    const hit = (state, type = "PHYSICAL") => damage(state, { attackHit: null,
        source: enemy, target: host, applyWay: "MELEE", parameters: parameters(600, type),
    });
    const arts = hit(initial, "ARTS");
    assert.equal(resolveSpeed(host.get(arts.state)), 100);
    const dodged = hit(arts.state);
    assert.equal(dodged.value.received.reason, "MISS");
    assert.equal(resolveSpeed(host.get(dodged.state)), 112);
    const second = hit({ ...dodged.state, tick: 1 });
    assert.equal(second.value.received.reason, "MISS");
    assert.equal(resolveSpeed(host.get(second.state)), 112);
    let state = effects.advance({ ...second.state, tick: 150 });
    assert.equal(resolveSpeed(host.get(state)), 112);
    state = effects.advance({ ...state, tick: 151 });
    assert.equal(resolveSpeed(host.get(state)), 100);
});

test("Jackie S2 replaces normal attacks with cooldown-limited counterattacks", () => {
    const {state: initial, host, enemy} = setup(1, 21); // .432, .447 and .283 against 40%, 15% and 70%.
    let state = chargeAndActivate(initial, host, 30).state;
    const atk = resolve({...profile, skillIndex: 1}, tables).attributes.attack;
    const hit = (at, type) => damage({...state, tick: at}, { attackHit: null,source: enemy, target: host, applyWay: "MELEE", parameters: parameters(600, type)});
    let incoming = hit(0, "ARTS");
    assert.equal(incoming.value.type, "APPLIED");
    state = incoming.state;
    assert.equal(resolveSpeed(host.get(state)), 100);
    incoming = hit(0, "PHYSICAL");
    assert.equal(incoming.value.received.reason, "MISS");
    state = incoming.state;
    incoming = hit(1, "PHYSICAL");
    assert.equal(incoming.value.received.reason, "MISS");
    state = incoming.state;
    for (let tick = 1; tick <= 25; tick++) state = advanceActions({...state, tick});
    assert.deepEqual(state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === enemy.id).map(e => e.amount), [atk * 1.6]);
    state = skills.advance({...state, tick: 540}, host);
    for (let tick = 540; tick < 570; tick++) state = advanceActions({...state, tick});
    assert.equal(state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === enemy.id).at(-1).amount, atk);
});
