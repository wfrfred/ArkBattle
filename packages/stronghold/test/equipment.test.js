import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireEquipment,
    confirmReplacement,
    consumeEquipment,
    destroyEquipment,
    equip,
    equipmentProgress,
    lockFormation,
    setEquipmentProgress,
    upgradeEquipment,
} from "arkbattle-stronghold/core";
import { buy, makeMatch, offer, operator } from "./helpers.js";

function item(id, upgrade = null) {
    return { id, upgrade };
}

function withCarrier(definition = {}) {
    const carrier = operator("A");
    return buy(makeMatch({ slots: [offer(carrier)], roster: [carrier], definition }), 0);
}

function worn(match) {
    return match.players[0].inventory.chess.get(0).equipment;
}

test("replacement preserves both items until acceptance and never compacts fixed slots", () => {
    const first = acquireEquipment(withCarrier(), 0, item("first"));
    const equipped = equip(first, 0, 0, 0, 1);
    assert.deepEqual(worn(equipped), [null, first.players[0].inventory.equipment[0]]);
    assert.equal(destroyEquipment(equipped, 0, 0), equipped);

    const ready = acquireEquipment(equipped, 0, item("next"));
    const proposal = equip(ready, 0, 1, 0, 1);
    const [choice] = proposal.players[0].choices;
    assert.equal(proposal.players[0].inventory, ready.players[0].inventory);
    assert.equal(destroyEquipment(proposal, 0, 1), proposal);
    const cancelled = confirmReplacement(proposal, 0, choice.id, false);
    assert.equal(cancelled.players[0].inventory, ready.players[0].inventory);
    assert.equal(cancelled.players[0].rngState, ready.players[0].rngState);

    const retry = equip(cancelled, 0, 1, 0, 1);
    assert.equal(confirmReplacement(retry, 0, choice.id, true), retry);
    const accepted = confirmReplacement(retry, 0, retry.players[0].choices[0].id, true);
    assert.deepEqual(worn(accepted), [null, ready.players[0].inventory.equipment[0]]);
    assert.deepEqual(accepted.players[0].inventory.equipment.filter(Boolean), []);
    assert.deepEqual(accepted.players[0].choices, []);
});

test("consuming either proposed item invalidates a replacement even if the same slot is reused", () => {
    const old = item("old", item("old+"));
    const next = item("new", item("new+"));
    const start = equip(acquireEquipment(withCarrier(), 0, old), 0, 0, 0, 1);
    const proposal = equip(acquireEquipment(start, 0, next), 0, 1, 0, 1);
    const [choice] = proposal.players[0].choices;
    assert.deepEqual(acquireEquipment(proposal, 0, next).players[0].choices, []);
    const merged = acquireEquipment(proposal, 0, old);
    assert.deepEqual(merged.players[0].choices, []);
    assert.deepEqual(worn(merged), [null, null]);
    assert.equal(merged.players[0].inventory.equipment[1].definition, old.upgrade);
    const reused = equip(acquireEquipment(merged, 0, old), 0, 4, 0, 1);
    assert.equal(worn(reused)[1].definition, old);
    assert.equal(confirmReplacement(reused, 0, choice.id, true), reused);
});

test("ordered recipes can consume worn material and chain upgrades through a full hand", () => {
    const result = item("result");
    const middle = item("middle", result);
    const recipes = [
        { materials: ["B", "A"], product: middle },
        { materials: ["A", "C"], product: item("other") },
    ];
    const start = withCarrier({ recipes, equipmentSlots: 2 });
    const equipped = equip(acquireEquipment(start, 0, item("B")), 0, 0, 0, 0);
    const full = acquireEquipment(acquireEquipment(equipped, 0, item("C")), 0, middle);
    const after = acquireEquipment(full, 0, item("A"));
    const { inventory, roundStats } = after.players[0];
    assert.deepEqual(worn(after), [null, null]);
    assert.equal(inventory.equipment[0], full.players[0].inventory.equipment[0]);
    assert.equal(inventory.equipment[1].definition, result);
    assert.deepEqual(inventory.pending, []);
    assert.equal(roundStats.equipmentMerges, 2);
    assert.equal(roundStats.equipmentUpgrades, 1);
});

test("a nested reward can consume the first product without repeating its merge", () => {
    const final = item("final");
    const middle = item("middle", final);
    const base = item("base", middle);
    const strategy = {
        id: "test",
        command: null,
        hooks: {
            equipmentMerged: [
                {
                    accepts: (_, context) => context.upgradeOrdinal === 1,
                    invoke(match, { player, product }) {
                        return acquireEquipment(match, player, product.definition);
                    },
                },
            ],
        },
    };
    const first = acquireEquipment(makeMatch({ strategy }), 0, base);
    const after = acquireEquipment(first, 0, base);
    const { inventory, roundStats } = after.players[0];
    assert.deepEqual(inventory.equipment.filter(Boolean), [{ id: 4, definition: final }]);
    assert.equal(roundStats.equipmentMerges, 2);
    assert.equal(roundStats.equipmentUpgrades, 2);
    assert.equal(after.players[1], first.players[1]);
});

test("progress follows the item and a direct upgrade does not claim a merge reward", () => {
    const base = item("base", item("advanced"));
    const start = acquireEquipment(withCarrier(), 0, base);
    const hand = { player: 0, equipment: 0, chess: null };
    const grown = setEquipmentProgress(start, hand, 3);
    const equipped = equip(grown, 0, 0, 0, 1);
    assert.equal(setEquipmentProgress(equipped, hand, 4), equipped);
    assert.equal(equipmentProgress(equipped, { ...hand, chess: 0 }), 3);
    const upgraded = upgradeEquipment(equipped, 0, 0);
    assert.equal(worn(upgraded)[1].definition, base.upgrade);
    assert.equal(upgraded.players[0].roundStats.equipmentMerges, 0);
    assert.equal(upgraded.players[0].roundStats.equipmentUpgrades, 0);
});

test("older overflow waits for a vacancy and retains its identity when refilled", () => {
    const base = item("base", item("product"));
    const start = makeMatch({ definition: { equipmentSlots: 1 } });
    const full = acquireEquipment(start, 0, item("blocker"));
    const waiting = acquireEquipment(acquireEquipment(full, 0, base), 0, base);
    const [first, second] = waiting.players[0].inventory.pending;
    assert.equal(destroyEquipment(waiting, 0, first.id), waiting);
    const refilled = destroyEquipment(waiting, 0, 0);
    assert.equal(refilled.players[0].inventory.equipment[0], first);
    assert.deepEqual(refilled.players[0].inventory.pending, [second]);
    const merged = acquireEquipment(refilled, 0, base);
    assert.equal(merged.players[0].inventory.equipment[0].definition, base.upgrade);
    assert.deepEqual(merged.players[0].inventory.pending, [second]);
    assert.equal(merged.players[0].inventory.nextEquipmentId, 5);
});

test("immediate consumption leaves an occupied slot intact and delayed consumption checks its carrier", () => {
    const delayed = {
        ...item("delayed"),
        hooks: {
            preparationFinished: [
                {
                    accepts: (_, context) => context.chess !== null,
                    invoke: (match, { player, equipment, chess }) =>
                        consumeEquipment(match, player, equipment, chess),
                },
            ],
        },
    };
    const reward = item("reward");
    const instant = {
        ...item("instant"),
        consumeOnEquip: true,
        requiresSlot: false,
        onEquip: (match, { player }) => acquireEquipment(match, player, reward),
    };
    const start = equip(acquireEquipment(withCarrier(), 0, delayed), 0, 0, 0, 0);
    const used = equip(acquireEquipment(start, 0, instant), 0, 1, 0, 0);
    assert.equal(worn(used)[0].definition, delayed);
    assert.equal(used.players[0].inventory.equipment[0].definition, reward);
    assert.equal(consumeEquipment(used, 0, 0, null), used);
    const locked = lockFormation(used, used.round, "TIMEOUT");
    assert.deepEqual(worn(locked), [null, null]);
});
