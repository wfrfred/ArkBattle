// Contract: [Rampaging Maneater](../../../../../../docs/content/enemies/act36side/rampaging-maneater.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as cards from "../../../../dist/core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../dist/core/battle/deployment/deck/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import {
    fearImmunity,
    hasImmunity,
    isSelfBound,
    silence,
} from "../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../dist/core/hook.js";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { remove, removing, setHook, tick, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle, player } from "../../../helpers/battle.js";
import { createCardDefinition } from "../../../helpers/deployable.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function plant(state) {
    return spawnEnemy(state, "enemy_10003_trwlpl_2", "WALK", { destination: null });
}

function request(card, tilePosition = [2, 1]) {
    return { card, tilePosition, direction: "RIGHT", quote: null };
}

function ally(overrides = {}, options = {}) {
    return {
        definition: createCardDefinition({ redeployTicks: 60, ...options }),
        unitDefinition: {
            id: "ally",
            hooks: Hooks.empty(),
            profession: { base: "GUARD", sub: "LORD", extra: [] },
            side: { value: "ALLY" },
            layer: { type: "GROUND" },
            targetable: {
                category: "DEFAULT",
                hatred: "CREATION_ORDER",
                taunt: attribute(0),
                restrictions: [],
            },
            vitality: vitality(),
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
            occupancy: { slot: "OCCUPANT" },
            ownership: {},
            deployable: { placement: "ALL", refund: null, placementRestrictions: [], retreatRestrictions: [] },
            ...overrides,
        },
    };
}

function encounter(input = ally()) {
    const initial = battle([], { initialCards: [input] });
    const [card] = cards.all(initial, player(initial));
    const deployed = cards.deploy(initial, request(card.ref));
    const [victim] = card.ref.get(deployed).units;
    assert.ok(victim);
    const enemy = plant(deployed);
    return { ...enemy, card: card.ref, victim };
}

test("Devour locks the exact card before death and leaves it in hand even for a cooldown bypass", () => {
    const hooks = Hooks.empty().set(removing, {
        id: "observe-devour",
        priority: 0,
        invoke(state, { reason, killer }) {
            assert.equal(reason, "DEATH");
            assert.equal(killer, enemy.ref);
            assert.equal(cards.canDeploy(state, bypass), false);
            return { state, value: undefined };
        },
    });
    const enemy = encounter(
        ally({ hooks }, { activeLimit: null, deployment: cards.unitDeployment }),
    );
    const bypass = { ...request(enemy.card, [3, 1]), quote: { dp: null, stock: 0, slots: 0 } };
    const before = advanceTo(enemy.state, 24);
    assert.equal(cards.canDeploy(before, bypass), true);
    const swallowed = advanceTo(before, 25);
    assert.equal(enemy.victim.get(swallowed), undefined);
    assert.equal(cards.isInHand(swallowed, enemy.card.get(swallowed)), true);
    assert.equal(cards.canDeploy(swallowed, request(enemy.card)), false);
});

test("Eat starts a full redeployment clock at completion using the current card modifiers", () => {
    const { state, card } = encounter();
    const held = advanceTo(state, 645);
    const changed = replace(
        held,
        cards.supply.setRedeployTimeContribution(card.get(held), {
            id: "redeploy",
            group: null,
            value: [modifier({ addition: -30 })],
        }),
    );
    assert.equal(cards.canDeploy(changed, request(card)), false);
    const finished = advanceTo(changed, 646);
    assert.equal(card.get(finished).supply.cooldown, 30);
    assert.equal(cards.canDeploy(advanceTo(finished, 675), request(card)), false);
    assert.equal(cards.canDeploy(advanceTo(finished, 676), request(card)), true);
});

test("the first card update determines which cooldown survives an early rescue", () => {
    const { state, card, ref } = encounter();
    const bitten = advanceTo(state, 25);
    const rescue = current => remove(current, ref, { reason: "DEATH", killer: null });
    const released = rescue(bitten);
    assert.equal(cards.canDeploy(advanceTo(released, 84), request(card)), false);
    assert.equal(cards.canDeploy(advanceTo(released, 85), request(card)), true);

    const between = update(bitten, ref, setHook(tick, {
        id: "rescue-before-effects", priority: 0,
        invoke: current => ({ state: rescue(current), value: undefined }),
    }));
    const freed = advanceTo(between, 26);
    assert.equal(cards.canDeploy(freed, request(card)), false);
    assert.equal(cards.canDeploy(advanceTo(freed, 27), request(card)), true);
});

test("Death during digestion invalidates only this plant's timer and keeps unrelated locks", () => {
    const initial = battle([], { initialCards: [ally(), ally()] });
    const [first, second] = cards.all(initial, player(initial)).map(cards.ref);
    const one = plant(cards.deploy(initial, request(first)));
    const two = plant(cards.deploy(advanceTo(one.state, 25), request(second)));
    const held = advanceTo(two.state, 75);
    const blocked = cards.setDeploymentRestriction(held, first, {
        id: "external",
        group: null,
        value: { allows: () => false },
    });
    const released = remove(blocked, one.ref, { reason: "DEATH", killer: null });
    assert.equal(cards.supply.isReady(first.get(released)), false);
    const next = advanceTo(released, 76);
    assert.equal(cards.canDeploy(next, request(first)), false);
    const clear = cards.removeDeploymentRestriction(next, first, "external");
    assert.equal(cards.canDeploy(clear, request(first)), true);
    assert.equal(cards.canDeploy(clear, request(second)), false);
});

test("Swallowing resists displacement, Eat adds fear immunity and interruption releases both", () => {
    const { state, card, ref } = encounter();
    const swallowed = advanceTo(state, 25);
    assert.equal(isSelfBound(swallowed, ref), true);
    assert.equal(hasImmunity(swallowed, ref, fearImmunity), false);
    assert.equal(unbalance.applyImpulse(swallowed, ref, [5, 0]).value, null);
    const eating = advanceTo(swallowed, 46);
    assert.equal(hasImmunity(eating, ref, fearImmunity), true);
    const interrupted = cancelForUnit(eating, ref, "INTERRUPTED");
    assert.equal(isSelfBound(interrupted, ref), false);
    assert.ok(unbalance.applyImpulse(interrupted, ref, [5, 0]).value);
    assert.equal(cards.canDeploy(advanceTo(interrupted, 47), request(card)), true);
});

test("A separate card pause survives interrupted digestion", () => {
    const { state, card, ref } = encounter();
    const held = advanceTo(state, 25);
    const paused = replace(held, cards.supply.setPaused(card.get(held), true));
    const released = cancelForUnit(advanceTo(paused, 46), ref, "INTERRUPTED");
    const waiting = advanceTo(released, 48);
    assert.equal(cards.canDeploy(waiting, request(card)), false);
    const resumed = replace(waiting, cards.supply.setPaused(card.get(waiting), false));
    assert.equal(cards.canDeploy(advanceTo(resumed, 49), request(card)), true);
});

test("Silence delays Eat without undoing the bite or releasing its card", () => {
    const { state, ref, card } = encounter();
    const silenced = install(state, ref, silence, {
        ...effectInitial,
        expiration: duration(55),
    }).state;
    const waiting = advanceTo(silenced, 50);
    assert.equal(cards.isInHand(waiting, card.get(waiting)), true);
    assert.equal(cards.canDeploy(waiting, request(card)), false);
    assert.equal(hasImmunity(waiting, ref, fearImmunity), false);
    assert.equal(hasImmunity(advanceTo(waiting, 56), ref, fearImmunity), true);
});

test("A lost target does not transfer the bite or start digestion", () => {
    const { state, victim } = encounter();
    const withdrawn = remove(advanceTo(state, 24), victim, { reason: "RETREAT" });
    const replacement = target(withdrawn, [1, 2], {
        side: { value: "ALLY" },
        layer: { type: "AIR" },
    });
    assert.ok(replacement.ref.get(advanceTo(replacement.state, 25)));
    assert.equal(replacement.ref.get(advanceTo(replacement.state, 70)), undefined);
});

test("A swallowed token recycles normally while the plant digests", () => {
    const { state, card, victim } = encounter(
        ally({ profession: { base: "TOKEN", sub: null, extra: [] } }),
    );
    const eating = advanceTo(state, 85);
    assert.equal(victim.get(eating), undefined);
    assert.equal(cards.canDeploy(eating, request(card)), true);
});

test("A rally point withdraws instead of dying when swallowed", () => {
    const { state, victim } = encounter(
        ally({
            profession: { base: "TOKEN", sub: null, extra: [] },
            rallyPoint: true,
        }),
    );
    const bitten = advanceTo(state, 25);
    const departure = bitten.events.find(
        (event) => event.type === "UNIT_REMOVED" && event.unit.ref === victim,
    );
    assert.equal(departure.reason, "RETREAT");
});

test("DEVOUR_IMMU protects non-characters from the kill but still consumes the bite", () => {
    const enemy = plant(battle());
    const token = target(enemy.state, [2, 1], {
        side: { value: "ALLY" },
        tags: { groups: [], filters: ["DEVOUR_IMMU"] },
    });
    const eating = advanceTo(token.state, 46);
    assert.ok(token.ref.get(eating));
    assert.equal(isSelfBound(eating, enemy.ref), true);
});
