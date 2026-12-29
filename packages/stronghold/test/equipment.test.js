import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput } from "arkbattle-stronghold";
import {
    acquireChess,
    board,
    acquireEquipment,
    copyChess,
    promoteChess,
    confirmReplacement,
    consumeEquipment,
    destroyEquipment,
    equip,
    equipmentMerged,
    equipmentProgress,
    lockFormation,
    preparationFinished,
    setEquipmentProgress,
    sellChess,
    upgradeEquipment,
} from "arkbattle-stronghold/core";
import { equipment, golden, makeMatch, normal, notify, operator, pool } from "./helpers.js";

function withCarrier(definition = {}) {
    const carrier = operator("A");
    const start = makeMatch({ definition: { ...definition, operatorPool: pool([carrier]) } });
    return acquireChess(start, start.players[0].ref, normal(carrier));
}

function worn(match) {
    return board.findChess(match.players[0].board, 0).equipment;
}

function trackLifecycle(events) {
    return {
        onEnable(self, { equipment, chess }) {
            events.push(["enable", equipment, chess]);
            return self;
        },
        onDisable(self, { equipment, chess }) {
            events.push(["disable", equipment, chess]);
            return self;
        },
        onEquip(match, { item, chess }) {
            events.push(["equip", item.ref.id, chess]);
            return match;
        },
    };
}

test("replacement preserves both items until acceptance and never compacts fixed slots", () => {
    const events = [];
    const lifecycle = trackLifecycle(events);
    const initial = withCarrier();
    const first = acquireEquipment(
        initial,
        initial.players[0].ref,
        normal(equipment("first", lifecycle)),
        "GRANT",
    );
    const equipped = equip(first, first.players[0].ref, 0, 0, 1);
    assert.deepEqual(events, [
        ["enable", 0, null],
        ["disable", 0, null],
        ["enable", 0, 0],
        ["equip", 0, 0],
    ]);
    events.length = 0;
    assert.deepEqual(worn(equipped), [null, first.players[0].board.backpack[0]]);
    assert.equal(destroyEquipment(equipped, equipped.players[0].ref, 0), equipped);

    const ready = acquireEquipment(
        equipped,
        equipped.players[0].ref,
        normal(equipment("next", lifecycle)),
        "GRANT",
    );
    const player = ready.players[0].ref;
    const replace = { type: "EQUIP", equipment: 1, chess: 0, slot: 1 };
    const proposal = applyInput(ready, player, replace);
    const [choice] = proposal.players[0].choices;
    assert.equal(proposal.players[0].board, ready.players[0].board);
    assert.equal(
        applyInput(proposal, player, { type: "DESTROY_EQUIPMENT", equipment: 1 }),
        proposal,
    );
    const answer = { type: "CONFIRM_REPLACEMENT", choice: choice.id, accept: false };
    const cancelled = applyInput(proposal, player, answer);
    assert.equal(cancelled.players[0].board, ready.players[0].board);
    assert.equal(cancelled.players[0].rngState, ready.players[0].rngState);
    assert.deepEqual(events, [["enable", 1, null]]);

    const retry = applyInput(cancelled, player, replace);
    assert.equal(applyInput(retry, player, { ...answer, accept: true }), retry);
    const accepted = applyInput(retry, player, {
        type: "CONFIRM_REPLACEMENT",
        choice: retry.players[0].choices[0].id,
        accept: true,
    });
    assert.deepEqual(worn(accepted), [null, ready.players[0].board.backpack[0]]);
    assert.deepEqual(accepted.players[0].board.backpack.filter(Boolean), []);
    assert.deepEqual(accepted.players[0].choices, []);
    assert.deepEqual(events, [
        ["enable", 1, null],
        ["disable", 1, null],
        ["disable", 0, 0],
        ["enable", 1, 0],
        ["equip", 1, 0],
    ]);
});

test("consuming either proposed item invalidates a replacement even if the same slot is reused", () => {
    const old = equipment("old", { golden: { id: "old+" } });
    const next = equipment("new", { golden: { id: "new+" } });
    const initial = withCarrier();
    const start = equip(
        acquireEquipment(initial, initial.players[0].ref, normal(old), "GRANT"),
        initial.players[0].ref,
        0,
        0,
        1,
    );
    const proposal = equip(
        acquireEquipment(start, start.players[0].ref, normal(next), "GRANT"),
        start.players[0].ref,
        1,
        0,
        1,
    );
    const [choice] = proposal.players[0].choices;
    assert.deepEqual(
        acquireEquipment(proposal, proposal.players[0].ref, normal(next), "GRANT").players[0]
            .choices,
        [],
    );
    const merged = acquireEquipment(proposal, proposal.players[0].ref, normal(old), "GRANT");
    assert.deepEqual(merged.players[0].choices, []);
    assert.deepEqual(worn(merged), [null, null]);
    assert.equal(merged.players[0].board.backpack[1].get(merged).form, old.golden);
    const reused = equip(
        acquireEquipment(merged, merged.players[0].ref, normal(old), "GRANT"),
        merged.players[0].ref,
        4,
        0,
        1,
    );
    assert.equal(worn(reused)[1].get(reused).definition, old);
    assert.equal(confirmReplacement(reused, reused.players[0].ref, choice.id, true), reused);
});

test("ordered recipes can consume worn material and chain upgrades through a full hand", () => {
    const middle = equipment("middle", { golden: { id: "result" } });
    const recipes = [
        { materials: ["B", "A"], product: normal(middle), upgrade: false },
        { materials: ["A", "C"], product: normal(equipment("other")), upgrade: false },
    ];
    const start = withCarrier({ recipes, board: { backpackSize: 2 } });
    const equipped = equip(
        acquireEquipment(start, start.players[0].ref, normal(equipment("B")), "GRANT"),
        start.players[0].ref,
        0,
        0,
        0,
    );
    const full = acquireEquipment(
        acquireEquipment(equipped, equipped.players[0].ref, normal(equipment("C")), "GRANT"),
        equipped.players[0].ref,
        normal(middle),
        "GRANT",
    );
    const after = acquireEquipment(full, full.players[0].ref, normal(equipment("A")), "GRANT");
    const { board: state, equipment: stats } = after.players[0];
    assert.deepEqual(worn(after), [null, null]);
    assert.equal(state.backpack[0], full.players[0].board.backpack[0]);
    assert.equal(state.backpack[1].get(after).definition, middle);
    assert.equal(state.backpack[1].get(after).form, middle.golden);
    assert.deepEqual(board.overflowEquipment(state).toArray(), []);
    assert.equal(stats.roundMerges, 2);
    assert.equal(stats.roundUpgrades, 1);
});

test("a nested reward can consume the first product without repeating its merge", () => {
    const middle = equipment("middle", { golden: { id: "final" } });
    const base = equipment("base");
    const recipes = [{ materials: ["base", "second"], product: normal(middle), upgrade: true }];
    const strategy = {
        id: "test",
        initialCommand: null,
        initialize: (self) => ({
            ...self,
            hooks: self.hooks.set(
                equipmentMerged,
                notify(
                    "duplicate",
                    (match, { player, product }) =>
                        acquireEquipment(match, player, product, "GRANT"),
                    (_, context) => context.upgradeOrdinal === 1,
                ),
            ),
        }),
    };
    const initial = makeMatch({ strategy, definition: { recipes } });
    const first = acquireEquipment(initial, initial.players[0].ref, normal(base), "GRANT");
    const after = acquireEquipment(
        first,
        first.players[0].ref,
        normal(equipment("second")),
        "GRANT",
    );
    const { board: state, equipment: stats } = after.players[0];
    const items = state.backpack.filter(Boolean);
    assert.equal(items.length, 1);
    const [ref] = items;
    assert.equal(ref.id, 4);
    assert.deepEqual(ref.get(after), { ref, ...golden(middle), poolExempt: true, progress: 0 });
    assert.equal(stats.roundMerges, 2);
    assert.equal(stats.roundUpgrades, 2);
    assert.equal(after.players[1], first.players[1]);
});

test("progress follows the item and a direct upgrade does not claim a merge reward", () => {
    const events = [];
    const base = equipment("base", { ...trackLifecycle(events), golden: { id: "advanced" } });
    const initial = withCarrier();
    const start = acquireEquipment(initial, initial.players[0].ref, normal(base), "GRANT");
    const hand = { player: start.players[0].ref, equipment: 0, chess: null };
    const grown = setEquipmentProgress(start, hand, 3);
    assert.deepEqual(events, [["enable", 0, null]]);
    const equipped = equip(grown, grown.players[0].ref, 0, 0, 1);
    assert.equal(setEquipmentProgress(equipped, hand, 4), equipped);
    assert.equal(equipmentProgress(equipped, hand), null);
    assert.equal(equipmentProgress(equipped, { ...hand, chess: 0 }), 3);
    events.length = 0;
    const upgraded = upgradeEquipment(equipped, equipped.players[0].ref, 0);
    assert.deepEqual(events, [
        ["disable", 0, 0],
        ["enable", 1, 0],
    ]);
    assert.equal(worn(upgraded)[1].get(upgraded).form, base.golden);
    assert.equal(worn(upgraded)[1].get(upgraded).progress, 0);
    assert.equal(upgraded.players[0].equipment.roundMerges, 0);
    assert.equal(upgraded.players[0].equipment.roundUpgrades, 0);
});

test("older overflow waits for a vacancy and retains its identity when refilled", () => {
    const events = [];
    const base = equipment("base", {
        golden: { id: "product" },
        onEnable(self, { equipment }) {
            events.push(["enable", equipment]);
            return {
                ...self,
                hooks: self.hooks.set(
                    equipmentMerged,
                    notify(`merge:${equipment}`, (match) => {
                        events.push(["merged", equipment]);
                        return match;
                    }),
                ),
            };
        },
        onDisable(self, { equipment }) {
            events.push(["disable", equipment]);
            return { ...self, hooks: self.hooks.remove(equipmentMerged, `merge:${equipment}`) };
        },
    });
    const start = makeMatch({ definition: { board: { backpackSize: 1 } } });
    const full = acquireEquipment(
        start,
        start.players[0].ref,
        normal(equipment("blocker")),
        "GRANT",
    );
    const waiting = acquireEquipment(
        acquireEquipment(full, full.players[0].ref, normal(base), "GRANT"),
        full.players[0].ref,
        normal(base),
        "GRANT",
    );
    const [first, second] = board.overflowEquipment(waiting.players[0].board);
    assert.deepEqual(events, []);
    assert.equal(destroyEquipment(waiting, waiting.players[0].ref, first.ref.id), waiting);
    const refilled = destroyEquipment(waiting, waiting.players[0].ref, 0);
    assert.equal(refilled.players[0].board.backpack[0], first.ref);
    assert.equal(first.ref.get(refilled), first);
    assert.deepEqual(board.overflowEquipment(refilled.players[0].board).toArray(), [second]);
    assert.deepEqual(events, [["enable", first.ref.id]]);
    const merged = acquireEquipment(refilled, refilled.players[0].ref, normal(base), "GRANT");
    assert.equal(merged.players[0].board.backpack[0].get(merged).form, base.golden);
    assert.deepEqual(board.overflowEquipment(merged.players[0].board).toArray(), [second]);
    assert.equal(merged.players[0].board.nextEquipmentId, 5);
    assert.deepEqual(events, [
        ["enable", first.ref.id],
        ["disable", first.ref.id],
        ["enable", 4],
        ["merged", 4],
    ]);
});

test("a merge can consume a later returned item before its turn without restoring it twice", () => {
    const strategy = {
        id: "reclaim",
        initialCommand: null,
        initialize: (self) => ({
            ...self,
            hooks: self.hooks.set(
                equipmentMerged,
                notify("reclaim", (match, { player }) => {
                    const later = match.players[player.index].board.backpack[1];
                    assert.equal(later.get(match).form.id, "second");
                    return consumeEquipment(match, {
                        player,
                        equipment: later.id,
                        chess: null,
                    });
                }),
            ),
        }),
    };
    const unit = operator("a", { golden: { id: "elite", requiredCopies: 3 } });
    const first = equipment("first", { golden: { id: "advanced" } });
    const initial = makeMatch({ strategy, definition: { operatorPool: pool([unit]) } });
    let match = acquireChess(initial, initial.players[0].ref, normal(unit));
    match = equip(
        acquireEquipment(match, match.players[0].ref, normal(first), "GRANT"),
        match.players[0].ref,
        0,
        0,
        0,
    );
    match = equip(
        acquireEquipment(match, match.players[0].ref, normal(equipment("second")), "GRANT"),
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
    const { board: state } = promoted.players[0];
    assert.deepEqual(
        state.backpack.filter(Boolean).map((ref) => ref.get(promoted).form),
        [first.golden],
    );
    assert.deepEqual(board.overflowEquipment(state).toArray(), []);
    assert.equal(worn(promoted)[1].id, 1);
});

test("slot-free consumption only accepts a null slot, even on a carrier with no slots", () => {
    const reward = equipment("reward");
    const instant = equipment("instant", {
        usage: "CONSUME",
        onEquip: (match, { player }) => acquireEquipment(match, player, normal(reward), "GRANT"),
    });
    const carrier = operator("a", { equipmentSlots: 0 });
    const initial = makeMatch({ definition: { operatorPool: pool([carrier]) } });
    const start = acquireEquipment(
        acquireChess(initial, initial.players[0].ref, normal(carrier)),
        initial.players[0].ref,
        normal(instant),
        "GRANT",
    );
    assert.equal(equip(start, start.players[0].ref, 0, 0, 0), start);
    const used = equip(start, start.players[0].ref, 0, 0, null);
    assert.deepEqual(worn(used), []);
    assert.equal(used.players[0].board.backpack[0].get(used).definition, reward);
});

test("slot consumption waits for confirmation and delayed consumption checks its carrier", () => {
    const delayed = equipment("delayed", {
        onEnable: (self, context) => ({
            ...self,
            hooks: self.hooks.set(
                preparationFinished,
                notify(
                    `consume:${context.equipment}`,
                    (match) => consumeEquipment(match, context),
                    () => context.chess !== null,
                ),
            ),
        }),
        onDisable: (self, { equipment }) => ({
            ...self,
            hooks: self.hooks.remove(preparationFinished, `consume:${equipment}`),
        }),
    });
    const instant = equipment("instant", { usage: "CONSUME_SLOT" });
    const initial = withCarrier();
    const start = equip(
        acquireEquipment(initial, initial.players[0].ref, normal(delayed), "GRANT"),
        initial.players[0].ref,
        0,
        0,
        0,
    );
    assert.equal(
        consumeEquipment(start, { player: start.players[0].ref, equipment: 0, chess: null }),
        start,
    );
    const player = start.players[0].ref;
    const second = acquireEquipment(start, player, normal(delayed), "GRANT");
    const both = equip(second, player, 1, 0, 1);
    const locked = lockFormation(both, both.round, "TIMEOUT");
    assert.deepEqual(worn(locked), [null, null]);
    assert.deepEqual(locked.players[0].hooks.get(preparationFinished), []);

    const ready = acquireEquipment(start, player, normal(instant), "GRANT");
    const proposal = equip(ready, ready.players[0].ref, 1, 0, 0);
    assert.equal(worn(proposal)[0].get(proposal).definition, delayed);
    const accepted = confirmReplacement(
        proposal,
        proposal.players[0].ref,
        proposal.players[0].choices[0].id,
        true,
    );
    assert.deepEqual(worn(accepted), [null, null]);
    assert.deepEqual(accepted.players[0].board.backpack.filter(Boolean), []);
    assert.deepEqual(accepted.players[0].hooks.get(preparationFinished), []);
});

test("pool delivery exempts golden forms and direct upgrades release normal copies", () => {
    const base = equipment("base", { golden: { id: "advanced" } });
    const start = makeMatch({ definition: { equipmentPool: pool([base]) } });
    const player = start.players[0].ref;
    const delivered = acquireEquipment(start, player, golden(base), "POOL");
    assert.equal(delivered.players[0].board.backpack[0].get(delivered).poolExempt, true);
    assert.equal(upgradeEquipment(delivered, player, 0), delivered);
    const held = acquireEquipment(delivered, player, normal(base), "POOL");
    assert.equal(held.players[0].board.backpack[1].get(held).poolExempt, false);
    const upgraded = upgradeEquipment(held, player, 1);
    assert.deepEqual(upgraded.equipmentPool, start.equipmentPool);
    assert.deepEqual(
        upgraded.players[0].board.backpack.map((ref) => ref?.get(upgraded).form).filter(Boolean),
        [base.golden, base.golden],
    );
});

test("mixed materials release only pooled copies and yield an independent recipe product", () => {
    const a = equipment("a");
    const b = equipment("b");
    const result = equipment("result");
    const recipes = [{ materials: ["a", "b"], product: normal(result), upgrade: false }];
    const start = makeMatch({ definition: { recipes, equipmentPool: pool([a, b]) } });
    const player = start.players[0].ref;
    const first = acquireEquipment(start, player, normal(a), "POOL");
    const merged = acquireEquipment(first, player, normal(b), "GRANT");
    const item = merged.players[0].board.backpack[0].get(merged);
    assert.equal(item.definition, result);
    assert.equal(item.form, result.normal);
    assert.equal(item.poolExempt, true);
    assert.deepEqual(merged.equipmentPool, start.equipmentPool);
});

test("a hidden carrier keeps its own gear until refill or formation lock", () => {
    let match = withCarrier({ board: { benchSize: 1 } });
    const { ref } = match.players[0];
    match = acquireEquipment(match, ref, normal(equipment("gear")), "GRANT");
    match = equip(match, ref, 0, 0, 1);
    match = copyChess(match, ref, 0);
    const [copy] = board.overflowChess(ref.get(match).board);
    const item = copy.equipment[1];
    assert.deepEqual(board.locateEquipment(ref.get(match).board, item), {
        type: "EQUIPPED",
        chess: copy.ref,
        slot: 1,
    });

    const refilled = board.move(match, ref, {
        from: { type: "BENCH", index: 0 },
        to: { type: "FIELD", tile: [0, 0], direction: "UP" },
    });
    assert.equal(ref.get(refilled).board.bench[0].chess.get(refilled).equipment[1], item);
    const locked = lockFormation(match, 1, "TIMEOUT");
    assert.equal(copy.ref.get(locked), undefined);
    assert.equal(item.get(locked), undefined);
    assert.equal(worn(locked)[1], worn(match)[1]);
});

test("gear returned to a full backpack waits behind existing overflow", () => {
    let match = withCarrier({ board: { backpackSize: 1 } });
    const { ref } = match.players[0];
    match = acquireEquipment(match, ref, normal(equipment("worn")), "GRANT");
    match = equip(match, ref, 0, 0, 1);
    const original = worn(match)[1];
    match = acquireEquipment(match, ref, normal(equipment("blocker")), "GRANT");
    match = acquireEquipment(match, ref, normal(equipment("waiting")), "GRANT");
    const [waiting] = board.overflowEquipment(ref.get(match).board);
    match = sellChess(match, ref, 0);
    match = destroyEquipment(match, ref, 1);
    assert.equal(ref.get(match).board.backpack[0], waiting.ref);
    assert.equal(board.locateEquipment(ref.get(match).board, original).type, "OVERFLOW");
});
