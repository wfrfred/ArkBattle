// Contract: [Roberta](../../../../../docs/content/operators/supporter/artificer/roberta.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create, createCard } from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
import { vitality as health } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const base = { elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const module = { id: "uniequip_002_robrta", level: 3 };

function deploy(state, card, tile, direction = "RIGHT") {
    const result = cards.deploy(state, { card, tilePosition: tile, direction, quote: null, restrictions: [] });
    assert.ok(result.value);
    return result;
}

function setup(config = {}) {
    const p = resolve({ ...base, ...config }, tables);
    const initial = battle([], {
        initialCards: [{
            definition: createCard(p),
            unitDefinition: create(p),
        }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const ownerCard = cards.all(initial).find(card => card.unitDefinition.id === "char_484_robrta").ref;
    const { state, value: owner } = deploy(initial, ownerCard, [1, 0]);
    const machineCard = cards.all(state).find(card => card.unitDefinition.id === tokenId).ref;
    return { p, state, owner, ownerCard, machineCard };
}

test("Owner departure clears machines and disables their supply until her next deployment", () => {
    const { state: initial, owner, machineCard, ownerCard } = setup();
    const placed = deploy(initial, machineCard, [0, 0]);
    let state = placed.state;
    assert.equal(machineCard.get(state).supply.stock, 2);
    state = remove(state, owner, { reason: "RETREAT" });
    assert.equal(placed.value.get(state), undefined);
    assert.equal(machineCard.get(state).supply.stock, 0);
    assert.equal(cards.canDeploy(state, { card: machineCard, tilePosition: [0, 0], direction: "RIGHT", restrictions: [], quote: null }), false);
    state = waitForCooldown(state, ownerCard);
    state = deploy(state, ownerCard, [1, 0]).state;
    assert.equal(machineCard.get(state).supply.stock, 3);
});

test("Roberta S2 stops attacking and restores one machine at its normal end", () => {
    const second = setup({ module });
    const victim = target(second.state, [2, 0]);
    let state = skill.modify(victim.state, second.owner, 100, false).state;
    state = skill.activate(state, skill.ref(second.owner.get(state).skill), null).state;
    const unit = second.owner.get(state);
    assert.equal(resolveCapacity(unit.definition.blocker, unit.blocker), second.p.attributes.blockCapacity + 1);

    assert.equal(second.machineCard.get(state).supply.stock, 3);
    state = advanceTo(state, state.tick + second.p.skill.durationTicks);
    assert.equal(second.machineCard.get(state).supply.stock, 3);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = advanceTo(state, state.tick + 1);
    assert.equal(second.machineCard.get(state).supply.stock, 4);
    const after = second.owner.get(state);
    assert.equal(resolveCapacity(after.definition.blocker, after.blocker), second.p.attributes.blockCapacity);
    state = advanceUntil(state, current => victim.ref.get(current).vitality.health.hp < 10000, 100);

});

function waitForCooldown(state, ref) {
    return advanceTo(state, state.tick + ref.get(state).supply.cooldown);
}

test("the same machine retains its remaining shield charges when the protected occupant changes", () => {
    let { state, owner, machineCard, p } = setup();
    const other = placeOperator(state, create(p), [4, 0]);
    state = other.state;
    const placed = deploy(state, machineCard, [3, 0]);
    state = placed.state;
    const hit = damage(state, { attackHit: null, source: null, target: other.ref, parameters: parameters(50, "TRUE") });
    assert.equal(hit.value.received.reason, "BLOCKED");
    state = remove(hit.state, other.ref, { reason: "RETREAT" });
    const replacement = placeOperator(state, create(p), [4, 0]);
    state = advanceTo(replacement.state, replacement.state.tick + 1);
    near(vitality.resolveDefense(state, replacement.ref.get(state)), p.attributes.defense * 1.33);
    const blocked = damage(state, { attackHit: null, source: null, target: replacement.ref, parameters: parameters(50, "TRUE") });
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(damage(blocked.state, { attackHit: null, source: null, target: replacement.ref, parameters: parameters(50, "TRUE") }).value.application.hpLoss, 50);
    assert.ok(owner.get(state));
    assert.ok(placed.value.get(state));
});
