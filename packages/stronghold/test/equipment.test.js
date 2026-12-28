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
    return acquireChess(start, start.players[0].ref, carrier, "NORMAL");
}

function worn(match) {
    return match.players[0].inventory.chess.get(0).equipment;
}

test("replacement preserves both items until acceptance and never compacts fixed slots", () => {
    const initial = withCarrier();
    const first = acquireEquipment(initial, initial.players[0].ref, equipment("first"), "GRANT");
    const equipped = equip(first, first.players[0].ref, 0, 0, 1);
    assert.deepEqual(worn(equipped), [null, first.players[0].inventory.equipment[0]]);
    assert.equal(destroyEquipment(equipped, equipped.players[0].ref, 0), equipped);

    const ready = acquireEquipment(equipped, equipped.players[0].ref, equipment("next"), "GRANT");
    const proposal = equip(ready, ready.players[0].ref, 1, 0, 1);
    const [choice] = proposal.players[0].choices;
    assert.equal(proposal.players[0].inventory, ready.players[0].inventory);
    assert.equal(destroyEquipment(proposal, proposal.players[0].ref, 1), proposal);
    const cancelled = confirmReplacement(proposal, proposal.players[0].ref, choice.id, false);
    assert.equal(cancelled.players[0].inventory, ready.players[0].inventory);
    assert.equal(cancelled.players[0].rngState, ready.players[0].rngState);

    const retry = equip(cancelled, cancelled.players[0].ref, 1, 0, 1);
    assert.equal(confirmReplacement(retry, retry.players[0].ref, choice.id, true), retry);
    const accepted = confirmReplacement(
        retry,
        retry.players[0].ref,
        retry.players[0].choices[0].id,
        true,
    );
    assert.deepEqual(worn(accepted), [null, ready.players[0].inventory.equipment[0]]);
    assert.deepEqual(accepted.players[0].inventory.equipment.filter(Boolean), []);
    assert.deepEqual(accepted.players[0].choices, []);
});

test("consuming either proposed item invalidates a replacement even if the same slot is reused", () => {
    const old = equipment("old", { upgrade: equipment("old+") });
    const next = equipment("new", { upgrade: equipment("new+") });
    const initial = withCarrier();
    const start = equip(
        acquireEquipment(initial, initial.players[0].ref, old, "GRANT"),
        initial.players[0].ref,
        0,
        0,
        1,
    );
    const proposal = equip(
        acquireEquipment(start, start.players[0].ref, next, "GRANT"),
        start.players[0].ref,
        1,
        0,
        1,
    );
    const [choice] = proposal.players[0].choices;
    assert.deepEqual(
        acquireEquipment(proposal, proposal.players[0].ref, next, "GRANT").players[0].choices,
        [],
    );
    const merged = acquireEquipment(proposal, proposal.players[0].ref, old, "GRANT");
    assert.deepEqual(merged.players[0].choices, []);
    assert.deepEqual(worn(merged), [null, null]);
    assert.equal(merged.players[0].inventory.equipment[1].definition, old.upgrade);
    const reused = equip(
        acquireEquipment(merged, merged.players[0].ref, old, "GRANT"),
        merged.players[0].ref,
        4,
        0,
        1,
    );
    assert.equal(worn(reused)[1].definition, old);
    assert.equal(confirmReplacement(reused, reused.players[0].ref, choice.id, true), reused);
});

test("ordered recipes can consume worn material and chain upgrades through a full hand", () => {
    const result = equipment("result");
    const middle = equipment("middle", { upgrade: result });
    const recipes = [
        { materials: ["B", "A"], product: middle, upgrade: false },
        { materials: ["A", "C"], product: equipment("other"), upgrade: false },
    ];
    const start = withCarrier({ recipes, equipmentSlots: 2 });
    const equipped = equip(
        acquireEquipment(start, start.players[0].ref, equipment("B"), "GRANT"),
        start.players[0].ref,
        0,
        0,
        0,
    );
    const full = acquireEquipment(
        acquireEquipment(equipped, equipped.players[0].ref, equipment("C"), "GRANT"),
        equipped.players[0].ref,
        middle,
        "GRANT",
    );
    const after = acquireEquipment(full, full.players[0].ref, equipment("A"), "GRANT");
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
    const initial = makeMatch({ strategy });
    const first = acquireEquipment(initial, initial.players[0].ref, base, "GRANT");
    const after = acquireEquipment(first, first.players[0].ref, base, "GRANT");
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
    const initial = withCarrier();
    const start = acquireEquipment(initial, initial.players[0].ref, base, "GRANT");
    const hand = { player: start.players[0].ref, equipment: 0, chess: null };
    const grown = setEquipmentProgress(start, hand, 3);
    const equipped = equip(grown, grown.players[0].ref, 0, 0, 1);
    assert.equal(setEquipmentProgress(equipped, hand, 4), equipped);
    assert.equal(equipmentProgress(equipped, hand), null);
    assert.equal(equipmentProgress(equipped, { ...hand, chess: 0 }), 3);
    const upgraded = upgradeEquipment(equipped, equipped.players[0].ref, 0);
    assert.equal(worn(upgraded)[1].definition, base.upgrade);
    assert.equal(worn(upgraded)[1].progress, 0);
    assert.equal(upgraded.players[0].roundStats.equipmentMerges, 0);
    assert.equal(upgraded.players[0].roundStats.equipmentUpgrades, 0);
});

test("older overflow waits for a vacancy and retains its identity when refilled", () => {
    const base = equipment("base", { upgrade: equipment("product") });
    const start = makeMatch({ definition: { equipmentSlots: 1 } });
    const full = acquireEquipment(start, start.players[0].ref, equipment("blocker"), "GRANT");
    const waiting = acquireEquipment(
        acquireEquipment(full, full.players[0].ref, base, "GRANT"),
        full.players[0].ref,
        base,
        "GRANT",
    );
    const [first, second] = waiting.players[0].inventory.pending;
    assert.equal(destroyEquipment(waiting, waiting.players[0].ref, first.item.id), waiting);
    const refilled = destroyEquipment(waiting, waiting.players[0].ref, 0);
    assert.equal(refilled.players[0].inventory.equipment[0], first.item);
    assert.deepEqual(refilled.players[0].inventory.pending, [second]);
    const merged = acquireEquipment(refilled, refilled.players[0].ref, base, "GRANT");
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
                        const later = match.players[player.index].inventory.equipment[1];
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
    const initial = makeMatch({ strategy, definition: { operatorPool: pool([unit]) } });
    let match = acquireChess(initial, initial.players[0].ref, unit, "NORMAL");
    match = equip(
        acquireEquipment(match, match.players[0].ref, first, "GRANT"),
        match.players[0].ref,
        0,
        0,
        0,
    );
    match = equip(
        acquireEquipment(match, match.players[0].ref, equipment("second"), "GRANT"),
        match.players[0].ref,
        1,
        0,
        1,
    );
    const promoted = promoteChess(
        copyChess(match, match.players[0].ref, 0),
        match.players[0].ref,
        1,
    );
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
    const initial = makeMatch({ definition: { operatorPool: pool([carrier]) } });
    const start = acquireEquipment(
        acquireChess(initial, initial.players[0].ref, carrier, "NORMAL"),
        initial.players[0].ref,
        instant,
        "GRANT",
    );
    assert.equal(equip(start, start.players[0].ref, 0, 0, 0), start);
    const used = equip(start, start.players[0].ref, 0, 0, null);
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
    const initial = withCarrier();
    const start = equip(
        acquireEquipment(initial, initial.players[0].ref, delayed, "GRANT"),
        initial.players[0].ref,
        0,
        0,
        0,
    );
    assert.equal(
        consumeEquipment(start, { player: start.players[0].ref, equipment: 0, chess: null }),
        start,
    );
    const ready = acquireEquipment(start, start.players[0].ref, instant, "GRANT");
    const proposal = equip(ready, ready.players[0].ref, 1, 0, 0);
    assert.equal(worn(proposal)[0].definition, delayed);
    const accepted = confirmReplacement(
        proposal,
        proposal.players[0].ref,
        proposal.players[0].choices[0].id,
        true,
    );
    assert.deepEqual(worn(accepted), [null, null]);
    assert.deepEqual(accepted.players[0].inventory.equipment.filter(Boolean), []);
    const locked = lockFormation(start, start.round, "TIMEOUT");
    assert.deepEqual(worn(locked), [null, null]);
});
