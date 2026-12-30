import { replace as replaceCard } from "../../dist/core/battle/deployment/deck/index.js";
import assert from "node:assert/strict";
import { Hooks } from "../../dist/core/hook.js";
import { step } from "../../dist/core/battle/index.js";
import * as cards from "../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../dist/core/battle/deployment/deck/card/operations.js";
import { attribute, vitality } from "./attribute.js";
import { battle, emptyDeployment, player } from "./battle.js";
import { spawn, spawnWithDeployment } from "./unit.js";
import * as skills from "../../dist/core/unit/capability/skill/index.js";
import { operatorCard } from "../../dist/content/operators/resolver.js";

export { operatorCard };

export function placeOperator(state, definition, tile) {
    return spawnWithDeployment(state, player(state), definition, tile, {
        occupancy: { tile, direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
}

export function deployOperator(unit, parameters, tilePosition, options = {}) {
    const initial = battle([], {
        ...options,
        initialCards: [operatorCard(unit, parameters)],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [card] = cards.all(initial, player(initial));
    const deployed = deployUnit(initial, {
        card: card.ref, tilePosition, direction: "RIGHT", quote: null,
    });
    assert.ok(deployed.value);
    return { initial, card: card.ref, state: deployed.state, ref: deployed.value };
}

export function deployAfterCooldown(state, card, tilePosition) {
    const ready = replaceCard(state, cards.supply.setCooldown(card.get(state), 0));
    return deployUnit(ready, { card, tilePosition, direction: "RIGHT", quote: null });
}

export function target(state, position, overrides = {}, initial = {}) {
    return spawn(state, {
        id: "target", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        tags: { groups: [], filters: [] }, layer: { type: "GROUND" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(10000), offense: { attack: attribute(10) }, presence: {},
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        ...overrides,
    }, position, initial);
}

export function advanceTo(state, tick) {
    assert.ok(Number.isSafeInteger(tick) && tick >= state.tick, "invalid target tick");
    while (state.tick < tick) state = step(state, []);
    return state;
}

export function advanceUntil(state, predicate, limit) {
    assert.ok(Number.isSafeInteger(limit) && limit >= 0, "invalid Tick budget");
    for (let i = 0; i < limit; i++) {
        state = step(state, []);
        if (predicate(state)) return state;
    }
    assert.fail("expected battle result did not occur within the Tick budget");
}

export function chargeAndActivate(state, host, amount) {
    state = skills.modify(state, host, amount, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null);
}

export function chargeAndRequest(state, host, amount) {
    state = skills.modify(state, host, amount, false).state;
    const result = skills.request(state, skills.ref(host.get(state).skill));
    assert.equal(result.value, true);
    return result.state;
}

export function near(actual, expected, tolerance = 1e-7) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}
