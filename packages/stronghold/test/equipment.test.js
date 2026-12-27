import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    copyChess,
    promoteChess,
    confirmReplacement,
    consumeEquipment,
    destroyEquipment,
    equip,
    equipmentProgress,
    lockFormation,
    setEquipmentProgress,
    upgradeEquipment,
} from "arkbattle-stronghold/core";
import { equipment, makeMatch, operator, pool } from "./helpers.js";

function withCarrier(definition = {}) {
    const carrier = operator("A");
    const start = makeMatch({ definition: { ...definition, operatorPool: pool([carrier]) } });
    return acquireChess(start, 0, carrier, "NORMAL");
}

function worn(match) {
    return match.players[0].inventory.chess.get(0).equipment;
}

test("replacement preserves both items until acceptance and never compacts fixed slots", () => {
    const first = acquireEquipment(withCarrier(), 0, equipment("first"), "GRANT");
    const equipped = equip(first, 0, 0, 0, 1);
    assert.deepEqual(worn(equipped), [null, first.players[0].inventory.equipment[0]]);
    assert.equal(destroyEquipment(equipped, 0, 0), equipped);

    const ready = acquireEquipment(equipped, 0, equipment("next"), "GRANT");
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
    const old = equipment("old", { upgrade: equipment("old+") });
    const next = equipment("new", { upgrade: equipment("new+") });
    const start = equip(acquireEquipment(withCarrier(), 0, old, "GRANT"), 0, 0, 0, 1);
    const proposal = equip(acquireEquipment(start, 0, next, "GRANT"), 0, 1, 0, 1);
    const [choice] = proposal.players[0].choices;
    assert.deepEqual(acquireEquipment(proposal, 0, next, "GRANT").players[0].choices, []);
    const merged = acquireEquipment(proposal, 0, old, "GRANT");
    assert.deepEqual(merged.players[0].choices, []);
    assert.deepEqual(worn(merged), [null, null]);
    assert.equal(merged.players[0].inventory.equipment[1].definition, old.upgrade);
    const reused = equip(acquireEquipment(merged, 0, old, "GRANT"), 0, 4, 0, 1);
    assert.equal(worn(reused)[1].definition, old);
    assert.equal(confirmReplacement(reused, 0, choice.id, true), reused);
});

test("ordered recipes can consume worn material and chain upgrades through a full hand", () => {
    const result = equipment("result");
    const middle = equipment("middle", { upgrade: result });
    const recipes = [
        { materials: ["B", "A"], product: middle, upgrade: false },
        { materials: ["A", "C"], product: equipment("other"), upgrade: false },
    ];
    const start = withCarrier({ recipes, equipmentSlots: 2 });
    const equipped = equip(acquireEquipment(start, 0, equipment("B"), "GRANT"), 0, 0, 0, 0);
    const full = acquireEquipment(
        acquireEquipment(equipped, 0, equipment("C"), "GRANT"),
        0,
        middle,
        "GRANT",
    );
    const after = acquireEquipment(full, 0, equipment("A"), "GRANT");
    const { inventory, roundStats } = after.players[0];
    assert.deepEqual(worn(after), [null, null]);
    assert.equal(inventory.equipment[0], full.players[0].inventory.equipment[0]);
    assert.equal(inventory.equipment[1].definition, result);
    assert.deepEqual(inventory.pending, []);
    assert.equal(roundStats.equipmentMerges, 2);
    assert.equal(roundStats.equipmentUpgrades, 1);
});

test("a nested reward can consume the first product without repeating its merge", () => {
    const final = equipment("final");
    const middle = equipment("middle", { upgrade: final });
    const base = equipment("base", { upgrade: middle });
    const strategy = {
        id: "test",
        initialCommand: null,
        hooks: {
            equipmentMerged: [
                {
                    accepts: (_, context) => context.upgradeOrdinal === 1,
                    invoke(match, { player, product }) {
                        return acquireEquipment(match, player, product.definition, "GRANT");
                    },
                },
            ],
        },
    };
    const first = acquireEquipment(makeMatch({ strategy }), 0, base, "GRANT");
    const after = acquireEquipment(first, 0, base, "GRANT");
    const { inventory, roundStats } = after.players[0];
    assert.deepEqual(inventory.equipment.filter(Boolean), [
        { id: 4, definition: final, poolExempt: true, progress: 0 },
    ]);
    assert.equal(roundStats.equipmentMerges, 2);
    assert.equal(roundStats.equipmentUpgrades, 2);
    assert.equal(after.players[1], first.players[1]);
});

test("progress follows the item and a direct upgrade does not claim a merge reward", () => {
    const base = equipment("base", { upgrade: equipment("advanced") });
    const start = acquireEquipment(withCarrier(), 0, base, "GRANT");
    const hand = { player: 0, equipment: 0, chess: null };
    const grown = setEquipmentProgress(start, hand, 3);
    const equipped = equip(grown, 0, 0, 0, 1);
    assert.equal(setEquipmentProgress(equipped, hand, 4), equipped);
    assert.equal(equipmentProgress(equipped, hand), null);
    assert.equal(equipmentProgress(equipped, { ...hand, chess: 0 }), 3);
    const upgraded = upgradeEquipment(equipped, 0, 0);
    assert.equal(worn(upgraded)[1].definition, base.upgrade);
    assert.equal(worn(upgraded)[1].progress, 0);
    assert.equal(upgraded.players[0].roundStats.equipmentMerges, 0);
    assert.equal(upgraded.players[0].roundStats.equipmentUpgrades, 0);
});

test("older overflow waits for a vacancy and retains its identity when refilled", () => {
    const base = equipment("base", { upgrade: equipment("product") });
    const start = makeMatch({ definition: { equipmentSlots: 1 } });
    const full = acquireEquipment(start, 0, equipment("blocker"), "GRANT");
    const waiting = acquireEquipment(acquireEquipment(full, 0, base, "GRANT"), 0, base, "GRANT");
    const [first, second] = waiting.players[0].inventory.pending;
    assert.equal(destroyEquipment(waiting, 0, first.item.id), waiting);
    const refilled = destroyEquipment(waiting, 0, 0);
    assert.equal(refilled.players[0].inventory.equipment[0], first.item);
    assert.deepEqual(refilled.players[0].inventory.pending, [second]);
    const merged = acquireEquipment(refilled, 0, base, "GRANT");
    assert.equal(merged.players[0].inventory.equipment[0].definition, base.upgrade);
    assert.deepEqual(merged.players[0].inventory.pending, [second]);
    assert.equal(merged.players[0].inventory.nextEquipmentId, 5);
});

test("a merge can consume a later returned item before its turn without restoring it twice", () => {
    const strategy = {
        id: "reclaim",
        initialCommand: null,
        hooks: {
            equipmentMerged: [
                {
                    invoke(match, { player }) {
                        const later = match.players[player].inventory.equipment[1];
                        assert.equal(later.definition.id, "second");
                        return consumeEquipment(match, {
                            player,
                            equipment: later.id,
                            chess: null,
                        });
                    },
                },
            ],
        },
    };
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 3 } });
    const first = equipment("first", { upgrade: equipment("advanced") });
    let match = acquireChess(
        makeMatch({ strategy, definition: { operatorPool: pool([unit]) } }),
        0,
        unit,
        "NORMAL",
    );
    match = equip(acquireEquipment(match, 0, first, "GRANT"), 0, 0, 0, 0);
    match = equip(acquireEquipment(match, 0, equipment("second"), "GRANT"), 0, 1, 0, 1);
    const promoted = promoteChess(copyChess(match, 0, 0), 0, 1);
    const { inventory } = promoted.players[0];
    assert.deepEqual(
        inventory.equipment.filter(Boolean).map((item) => item.definition),
        [first.upgrade],
    );
    assert.deepEqual(inventory.pending, []);
    assert.equal(worn(promoted)[1].id, 1);
});

test("slot-free consumption only accepts a null slot, even on a carrier with no slots", () => {
    const reward = equipment("reward");
    const instant = equipment("instant", {
        usage: "CONSUME",
        onEquip: (match, { player }) => acquireEquipment(match, player, reward, "GRANT"),
    });
    const carrier = operator("a", { equipmentSlots: 0 });
    const start = acquireEquipment(
        acquireChess(
            makeMatch({ definition: { operatorPool: pool([carrier]) } }),
            0,
            carrier,
            "NORMAL",
        ),
        0,
        instant,
        "GRANT",
    );
    assert.equal(equip(start, 0, 0, 0, 0), start);
    const used = equip(start, 0, 0, 0, null);
    assert.deepEqual(worn(used), []);
    assert.equal(used.players[0].inventory.equipment[0].definition, reward);
});

test("slot consumption waits for confirmation and delayed consumption checks its carrier", () => {
    const delayed = equipment("delayed", {
        hooks: {
            preparationFinished: [
                {
                    accepts: (_, context) => context.chess !== null,
                    invoke: consumeEquipment,
                },
            ],
        },
    });
    const instant = equipment("instant", { usage: "CONSUME_SLOT" });
    const start = equip(acquireEquipment(withCarrier(), 0, delayed, "GRANT"), 0, 0, 0, 0);
    assert.equal(consumeEquipment(start, { player: 0, equipment: 0, chess: null }), start);
    const ready = acquireEquipment(start, 0, instant, "GRANT");
    const proposal = equip(ready, 0, 1, 0, 0);
    assert.equal(worn(proposal)[0].definition, delayed);
    const accepted = confirmReplacement(proposal, 0, proposal.players[0].choices[0].id, true);
    assert.deepEqual(worn(accepted), [null, null]);
    assert.deepEqual(accepted.players[0].inventory.equipment.filter(Boolean), []);
    const locked = lockFormation(start, start.round, "TIMEOUT");
    assert.deepEqual(worn(locked), [null, null]);
});
