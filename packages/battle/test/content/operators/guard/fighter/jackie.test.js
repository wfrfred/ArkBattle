// Contract: [Content](../../../../../../../docs/content/operators/guard/fighter/jackie.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/fighter/jackie/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, chargeAndActivate, advanceTo, advanceUntil } from "../../../../helpers/scenario.js";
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
    const second = hit(step(dodged.state, []));
    assert.equal(second.value.received.reason, "MISS");
    assert.equal(resolveSpeed(host.get(second.state)), 112);
    let state = advanceTo(second.state, 151);
    assert.equal(resolveSpeed(host.get(state)), 112);
    state = step(state, []);
    assert.equal(resolveSpeed(host.get(state)), 100);
});

test("Jackie S2 replaces normal attacks with cooldown-limited counterattacks", () => {
    const {state: initial, host, enemy} = setup(1, 21); // .432, .447 and .283 against 40%, 15% and 70%.
    let state = chargeAndActivate(initial, host, 30).state;
    const atk = resolve({...profile, skillIndex: 1}, tables).attributes.attack;
    const hit = (type) => damage(state, { attackHit: null,source: enemy, target: host, applyWay: "MELEE", parameters: parameters(600, type)});
    let incoming = hit("ARTS");
    assert.equal(incoming.value.type, "APPLIED");
    state = incoming.state;
    assert.equal(resolveSpeed(host.get(state)), 100);
    incoming = hit("PHYSICAL");
    assert.equal(incoming.value.received.reason, "MISS");
    state = incoming.state;
    state = step(state, []);
    incoming = hit("PHYSICAL");
    assert.equal(incoming.value.received.reason, "MISS");
    state = incoming.state;
    const hits = state => state.events.filter(e => e.type === "DAMAGE" && e.targetUnitId === enemy.id);
    const counterHits = [];
    while (state.tick < 540) {
        state = step(state, []);
        counterHits.push(...hits(state));
    }
    assert.deepEqual(counterHits.map(e => e.amount), [atk * 1.6]);
    assert.notEqual(host.get(state).skill.activation, null);
    state = step(state, []);
    assert.equal(host.get(state).skill.activation, null);
    state = advanceUntil(state, state => hits(state).length > 0, 30);
    assert.equal(hits(state)[0].amount, atk);
});
