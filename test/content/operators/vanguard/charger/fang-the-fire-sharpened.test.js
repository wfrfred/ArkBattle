// Contract: [Content](../../../../../docs/content/operators/vanguard/charger/fang-the-fire-sharpened.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle, emptyDeployment } from "../../../../helpers/battle.js";
import { vitality, attribute } from "../../../../helpers/attribute.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/unit.js";
import { create as standardCard } from "../../../../../dist/content/operators/common/card.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const profile = { elite: 2, level: 70, trust: 100, potential: 1, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_fang2", level: 3 };

function build(overrides) {
    return resolve({ ...profile, ...overrides }, tables);
}

function otherCard(id, base = "GUARD", cost = 10) {
    return {
        definition: standardCard({ cost, redeployTime: 70, placement: "MELEE" }),
        unitDefinition: {
            id, hooks: Hooks.empty(), side: { value: "ALLY" },
            profession: { base, sub: base === "GUARD" ? "DREADNOUGHT" : null, extra: [] },
            vitality: vitality(100), occupancy: { slot: "OCCUPANT" },
            deployable: { placement: "MELEE", retreatRestrictions: [], refund: null },
        },
    };
}

function deploy(state, card, tilePosition) {
    return cards.deploy(state, { card, tilePosition, direction: "RIGHT", quote: null, restrictions: [] });
}

test("Fang spends her first discount once, and withdrawal discounts all registered operator cards until one succeeds", () => {
    const p = build({ module: moduleX });
    let state = battle([], {
        initialCards: [
            { definition: createCard(p), unitDefinition: create(p) },
            otherCard("active"), otherCard("cooldown"), otherCard("ready"),
            otherCard("token", "TOKEN"), otherCard("trap", "TRAP"),
        ],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const card = id => cards.all(state).find(entry => entry.unitDefinition.id === id).ref;
    const fang = card("char_1036_fang2");
    const active = card("active");
    const cooldown = card("cooldown");
    const ready = card("ready");
    const token = card("token");
    const trap = card("trap");
    const cost = ref => cards.dp.resolveCost(state, ref.get(state));

    const before = state.deployment.dp.balance;
    assert.equal(cost(fang), p.attributes.cost - 4);
    const deployed = deploy(state, fang, [0, 0]);
    assert.ok(deployed.value);
    state = deployed.state;
    assert.equal(state.deployment.dp.balance, before - (p.attributes.cost - 4));
    assert.equal(cost(fang), p.attributes.cost);
    const ally = deploy(state, active, [1, 0]);
    const departed = deploy(ally.state, cooldown, [2, 0]);
    state = retreat(departed.state, departed.value);
    state = replace(state, cards.dp.setCostContribution(ready.get(state), {
        id: "test/other-discount", group: null, value: cards.dp.create({ finalAddition: -3 }),
    }));
    state = retreat(state, deployed.value);

    assert.equal(cost(fang), Math.floor(p.attributes.cost * 1.5) - 2);
    assert.equal(cost(active), 8);
    assert.equal(cost(cooldown), 13);
    assert.equal(cost(ready), 5);
    assert.equal(cost(token), 10);
    assert.equal(cost(trap), 10);

    const failed = deploy(state, ready, [1, 0]);
    assert.equal(failed.value, null);
    state = failed.state;
    const tokenEntered = deploy(state, token, [3, 0]);
    assert.ok(tokenEntered.value);
    const trapEntered = deploy(tokenEntered.state, trap, [4, 0]);
    assert.ok(trapEntered.value);
    state = trapEntered.state;
    assert.equal(cost(ready), 5);
    const balance = state.deployment.dp.balance;
    const entered = deploy(state, ready, [2, 0]);
    assert.ok(entered.value);
    state = entered.state;
    assert.equal(state.deployment.dp.balance, balance - 5);
    assert.equal(cost(fang), Math.floor(p.attributes.cost * 1.5));
    assert.equal(cost(active), 10);
    assert.equal(cost(cooldown), 15);
    assert.equal(cost(ready), 7);

    state = advanceTo(state, state.tick + fang.get(state).supply.cooldown);
    const again = deploy(state, fang, [0, 0]);
    assert.ok(again.value);
    state = remove(again.state, again.value, { reason: "DEATH", killer: null });
    assert.equal(cost(active), 10);
});

test("Fang S1 makes two separate releases on the same target and grants extra DP on genuine kills", () => {
    const p = build();
    const fang = placeOperator(battle(), create(p), [2, 1]);
    const enemy = target(fang.state, [3, 1], { vitality: vitality(p.attributes.attack * p.skill.attackScale * 1.5) });
    const fragile = target(enemy.state, [3.1, 1], {
        vitality: vitality(1),
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-1, -2, 2), restrictions: [] },
    });
    const other = target(fragile.state, [3.2, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-2, -2, 2), restrictions: [] },
    });

    let state = modify(other.state, fang.ref, p.skill.cost * 2, false).state;
    const hits = [];
    const releases = [];
    for (let i = 0; i < 65 && releases.length < 4; i++) {
        state = step(state, []);
        releases.push(...state.events.filter(event => event.type === "ACTION_RELEASED"));
        hits.push(...state.events.filter(event => event.type === "DAMAGE"));
    }
    assert.equal(releases.length, 4);
    assert.deepEqual(hits.map(hit => hit.targetUnitId), [enemy.ref.id, enemy.ref.id, fragile.ref.id]);
    near(hits[0].amount, p.attributes.attack * p.skill.attackScale);
    assert.ok(hits[1].tick > hits[0].tick);
    assert.equal(enemy.ref.get(state), undefined);
    assert.equal(fragile.ref.get(state), undefined);
    assert.equal(state.deployment.dp.balance, 4);
    assert.equal(other.ref.get(state).vitality.health.hp, 10000);
});

test("Fang S2 immediately attacks up to her block capacity, then restores normal attacks at expiry", () => {
    const p = build({ skillIndex: 1 });
    const fang = placeOperator(battle(), create(p), [2, 1]);
    let state = fang.state;
    const first = target(state, [3, 1], { vitality: vitality(100000) });
    const second = target(first.state, [3.1, 1], { vitality: vitality(100000) });
    const third = target(second.state, [3.2, 1], { vitality: vitality(100000) });
    state = third.state;
    state = update(state, fang.ref, blocker.setCapacityContribution({
        id: "test/extra-block", group: null, value: [{ type: "ADD", value: 1 }],
    }));
    const current = fang.ref.get(state);
    assert.equal(blocker.resolveCapacity(current.definition.blocker, current.blocker), p.attributes.blockCapacity + 2);
    near(resolveAttack(state, current), p.attributes.attack * (1 + p.skill.attack));
    near(resolveDefense(state, current), p.attributes.defense * (1 + p.skill.defense));
    state = advanceUntil(state, s => s.events.some(event => event.type === "DAMAGE"), 35);
    const hits = state.events.filter(event => event.type === "DAMAGE");
    assert.deepEqual(new Set(hits.map(hit => hit.targetUnitId)), new Set([first.ref.id, second.ref.id, third.ref.id]));

    state = advanceTo(state, p.skill.durationTicks + 1);
    const final = fang.ref.get(state);
    assert.equal(final.skill.activation, null);
    assert.equal(blocker.resolveCapacity(final.definition.blocker, final.blocker), p.attributes.blockCapacity + 1);
    state = advanceUntil(state, s => s.events.some(event => event.type === "DAMAGE"), 35);
    assert.equal(state.events.filter(event => event.type === "DAMAGE").length, 1);
});
