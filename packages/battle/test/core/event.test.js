import { vitality as defineVitality, elemental as defineElemental } from "../helpers/attribute.js";
// Contract: [event](../../../../docs/architecture/event.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../helpers/battle.js";
import { Hooks } from "../../dist/core/hook.js";
import * as units from "../../dist/core/unit/index.js";
import * as hpDamage from "../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../dist/core/battle/resource/hp/decrease.js";
import * as hpHealing from "../../dist/core/battle/resource/hp/healing/index.js";
import * as hpIncrease from "../../dist/core/battle/resource/hp/increase.js";
import * as epDamage from "../../dist/core/battle/resource/ep/damage/index.js";
import * as epHealing from "../../dist/core/battle/resource/ep/healing/index.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import { defineContentEvent, emitContentEvent, isContentEvent, step } from "../../dist/core/battle/index.js";

import { allyBursts } from "../../dist/core/effects/elemental/index.js";
import { update } from "../../dist/core/unit/operations.js";

const elemental = defineElemental(allyBursts);

test("EVENT-01: resource operations emit actual changes and only HP cancellations emit zero", () => {
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "receiver", hooks: Hooks.empty(), elemental,
        vitality: defineVitality(1000),
    }, position: [1, 1] }]);
    const target = units.ref(get(state, 0));
    const hp = {
        source: null, target,
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true, killer: null, parameters: { type: "ELEMENTAL", attack: { power: 50, multiplier: 1, addition: 0 } },
    };
    state = hpDamage.deal(state, hp).state;
    const elementalRecovery = { source: null, target, parameters: { power: 40 } };
    state = epHealing.heal(state, elementalRecovery).state;
    const injury = { source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 100 } };
    state = epDamage.deal(state, injury).state;
    state = epHealing.heal(state, elementalRecovery).state;
    const recovery = { source: null, target, parameters: { power: 30, multiplier: 1 } };
    state = hpHealing.heal(state, recovery).state;
    state = update(state, target, units.setHook(epDamage.receiving, {
        priority: 0,
        id: "reduction",
        invoke: (current, _context, pending) => ({
            state: current,
            value: { ...pending, amount: pending.amount - 200 },
        }),
    }));
    state = epDamage.deal(state, injury).state;

    for (const [operation, direction] of [[hpDamage, hpDecrease], [hpHealing, hpIncrease], [epDamage, epDamage]]) {
        state = update(state, target, units.setHook(operation.beforeReceive, {
            priority: 0,
            id: "cancel",
            invoke: (current, { forbidden }, pending) => ({
                state: current,
                value: direction.cancel(pending, "UNSPECIFIED", forbidden),
            }),
        }));
    }
    const cancelledDamage = hpDamage.deal(state, hp);
    const cancelledHealing = hpHealing.heal(cancelledDamage.state, recovery);
    const cancelledInjury = epDamage.deal(cancelledHealing.state, injury);
    assert.deepEqual(
        [cancelledDamage.value.type, cancelledHealing.value.type, cancelledInjury.value.type],
        ["CANCELLED", "CANCELLED", "CANCELLED"],
    );

    const received = { target, position: [1, 1], tick: 0 };
    const events = [
        { type: "UNIT_ENTERED", unit: target, position: [1, 1], tick: 0 },
        { type: "DAMAGE", ...received, amount: 50, damageType: "ELEMENTAL", cancelReason: null },
        { type: "ELEMENTAL_INJURY_HEALED", ...received, amount: 0 },
        { type: "ELEMENTAL_INJURY", ...received, amount: 100, elementType: "NEURAL" },
        { type: "ELEMENTAL_INJURY_HEALED", ...received, amount: 40 },
        { type: "HEAL", ...received, amount: 30 },
        { type: "ELEMENTAL_INJURY", ...received, amount: 0, elementType: "NEURAL" },
        { type: "DAMAGE", ...received, amount: 0, damageType: "ELEMENTAL", cancelReason: "UNSPECIFIED" },
        { type: "HEAL", ...received, amount: 0 },
    ];
    assert.deepEqual(step(cancelledInjury.state, []).events, []);
    assert.deepEqual(cancelledInjury.state.events, events);
});

test("EVENT-02: a Burst keeps its original position through movement and death in the same Tick", () => {
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "receiver", hooks: Hooks.empty(), elemental, presence: {},
        vitality: defineVitality(2000),
    }, position: [1, 1] }]);
    const target = units.ref(get(state, 0));
    const injury = { source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "BURN", power: 1000 } };
    state = epDamage.deal(state, injury).state;
    state = update(state, target, presence.appear([4, 1]));
    const lethal = {
        source: null, target,
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true, killer: null, parameters: { type: "TRUE", attack: { power: 2000, multiplier: 1, addition: 0 } },
    };
    state = hpDamage.deal(state, lethal).state;

    assert.equal(get(state, 0), undefined);
    assert.deepEqual(state.events.map(({ type }) => type), [
        "UNIT_ENTERED", "ELEMENTAL_INJURY", "ELEMENTAL_BURST", "DAMAGE",
        "UNIT_RELOCATED", "DAMAGE", "UNIT_REMOVED",
    ]);
    const [entered, injuryEvent, burst, burn, relocation, lethalHit, removed] = state.events;
    for (const event of [entered, injuryEvent, burst, burn, relocation, lethalHit]) {
        assert.equal(event.unit ?? event.target, target);
    }
    assert.equal(target.get(state), undefined);
    assert.deepEqual(entered.position, [1, 1]);
    assert.deepEqual(injuryEvent.position, [1, 1]);
    assert.deepEqual(burst, {
        type: "ELEMENTAL_BURST", unit: target, elementType: "BURN", position: [1, 1], tick: 0,
    });
    assert.deepEqual(burn.position, [1, 1]);
    assert.deepEqual(relocation, {
        type: "UNIT_RELOCATED", unit: target, from: [1, 1], to: [4, 1], tick: 0,
    });
    assert.deepEqual(lethalHit.position, [4, 1]);
    assert.equal(removed.unit.ref, target);
    assert.equal(removed.unit.lifecycle, "ENDING");
    assert.deepEqual(removed.unit.position, [4, 1]);
    assert.equal(removed.reason, "DEATH");
    assert.equal(removed.tick, 0);
});

test("EVENT-03: typed Content events share the ordered transient output and match their exact key", () => {
    const cue = defineContentEvent("test/cue");
    const sameId = defineContentEvent("test/cue");
    const initial = step(battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "receiver", hooks: Hooks.empty(), vitality: defineVitality(100),
    }, position: [1, 1] }]), []);
    const target = units.ref(get(initial, 0));
    const first = emitContentEvent(initial, cue, { unit: target, charges: 2 });
    const damage = {
        source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE",
        attackHit: null, hitRecovery: true, killer: null,
        parameters: { type: "TRUE", attack: { power: 10, multiplier: 1, addition: 0 } },
    };
    const damaged = hpDamage.deal(first, damage).state;
    const second = emitContentEvent(damaged, sameId, { text: "different contract" });
    const final = emitContentEvent(second, cue, { unit: target, charges: 1 });

    assert.deepEqual(initial.events, []);
    assert.equal(final.events.length, 4);
    assert.deepEqual(final.events.map(event => event.tick), [1, 1, 1, 1]);
    assert.ok(isContentEvent(final.events[0], cue));
    assert.equal(final.events[0].payload.unit, target);
    assert.deepEqual(final.events[0].payload, { unit: target, charges: 2 });
    assert.deepEqual(final.events[1], {
        type: "DAMAGE", target, position: [1, 1], amount: 10, damageType: "TRUE", cancelReason: null, tick: 1,
    });
    assert.equal(isContentEvent(final.events[1], cue), false);
    assert.ok(isContentEvent(final.events[2], sameId));
    assert.equal(isContentEvent(final.events[2], cue), false);
    assert.equal(isContentEvent(final.events[0], sameId), false);
    assert.deepEqual(final.events[2].payload, { text: "different contract" });
    assert.ok(isContentEvent(final.events[3], cue));
    assert.deepEqual(final.events[3].payload, { unit: target, charges: 1 });
    assert.deepEqual(final.events.filter(event => isContentEvent(event, cue)).map(event => event.payload.charges), [2, 1]);
    assert.equal(first.events.length, 1);
    assert.equal(second.events.length, 3);
    const next = step(final, []);
    assert.deepEqual(next.events, []);
    assert.equal(final.events.length, 4);
    const replay = emitContentEvent(next, cue, { unit: target, charges: 0 });
    assert.equal(replay.events[0].tick, 2);
    assert.ok(isContentEvent(replay.events[0], cue));
});
