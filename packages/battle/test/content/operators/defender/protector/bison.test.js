// Contract: [Bison](../../../../../../../docs/content/operators/defender/protector/bison.md), [Effect](../../../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bison/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/defender/protector/bison/unit.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle, player } from "../../../../helpers/battle.js";
import { placeOperator, target, near, advanceTo, chargeAndActivate } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_bison", level: 3 };
const build = (overrides = {}) => resolve({ ...profile, ...overrides }, tables);

function ally(state, position, profession = "GUARD", extra = []) {
    return target(state, position, {
        side: { value: "ALLY" }, profession: { base: profession, sub: profession === "GUARD" ? "CENTURION" : profession === "MEDIC" ? "MEDIC" : null, extra }, tags: { groups: [], filters: [] },
        vitality: vitality(1000, { defense: attribute(100) }),
    });
}
function activate(state, host) {
    return chargeAndActivate(state, host, 100).state;
}

test("Bison cross-cover starts on entry and covers rear allies of eligible base professions", () => {
    const p = build();
    const initial = battle([], { initialCards: [{ definition: createCard(p), unitDefinition: create(p) }] });
    const [card] = cards.all(initial, player(initial)).map(cards.ref);
    near(cards.queryUnit(initial, card, resolveDefense), p.attributes.defense);
    const rear = ally(initial, [2, 1], "GUARD");
    const front = ally(rear.state, [4, 1], "GUARD");
    const host = deployUnit(front.state, {
        card, tilePosition: [3, 1], direction: "RIGHT",
        quote: { dp: null, stock: 1, slots: 1 },
    });
    near(resolveDefense(host.state, host.value.get(host.state)), p.attributes.defense + 50);
    near(resolveDefense(host.state, rear.ref.get(host.state)), 150);
    near(resolveDefense(host.state, front.ref.get(host.state)), 100);

    let state = update(host.state, rear.ref, appear([1, 1]));
    const medic = ally(state, [2, 1], "MEDIC", ["GUARD"]);
    state = medic.state;
    near(resolveDefense(state, medic.ref.get(state)), 100);

    state = update(state, medic.ref, appear([5, 1]));
    const upgraded = placeOperator(step(state, []), create(build({ module: moduleX })), [6, 1]);
    near(resolveDefense(upgraded.state, medic.ref.get(upgraded.state)), 180);
});

test("Bison S2 stops his attack and protects adjacent allies regardless of profession", () => {
    const p = build();
    const front = ally(battle(), [4, 1], "MEDIC");
    const distant = ally(front.state, [5, 1], "GUARD");
    const host = placeOperator(distant.state, create(p), [3, 1]);
    const enemy = target(host.state, [3.5, 1], { blockable: { volume: 1, restrictions: [] } });
    let state = blocking.acquire(enemy.state, host.ref, enemy.ref);
    const attack = actions.ref(host.ref.get(state).action.actions.get("normal-attack"));
    const started = actions.start(state, attack);
    assert.ok(started.value);
    state = activate(started.state, host.ref);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, attack).value, null);
    near(resolveDefense(state, front.ref.get(state)), 130);
    near(resolveDefense(state, distant.ref.get(state)), 100);
    state = advanceTo(state, p.skill.durationTicks + 1);
    assert.ok(host.ref.get(state).action.actions.get("normal-attack").execution);
    near(resolveDefense(state, front.ref.get(state)), 100);
});
