import assert from "node:assert/strict";
import { test } from "node:test";
import { applyInput, canManualRefresh } from "arkbattle-stronghold";
import {
    acquireChess,
    board,
    installPlayerEffect,
    lockFormation,
    settleBatch,
} from "arkbattle-stronghold/core";
import { makeMatch, normal, operator, pool, victory } from "./helpers.js";

test("ready blocks player refresh until the same seat withdraws readiness", () => {
    const start = makeMatch({ funds: 0, freeRefreshes: 1 });
    const { ref } = start.players[0];
    const refresh = { type: "REFRESH" };
    const ready = applyInput(start, ref, { type: "READY", ready: true });
    assert.equal(canManualRefresh(ready, ref), false);
    assert.equal(applyInput(ready, ref, refresh), ready);

    const open = applyInput(ready, ref, { type: "READY", ready: false });
    assert.equal(canManualRefresh(open, ref), true);
    assert.equal(ref.get(applyInput(open, ref, refresh)).shop.freeRefreshes, 0);
});

test("ordinary preparation replaces unspent funds with the next round's income", () => {
    const start = makeMatch({ definition: { rounds: [{ income: 4 }, { income: 5 }] } });
    const battle = lockFormation(start, 1, "TIMEOUT");
    assert.equal(settleBatch(battle, victory(battle)).players[0].economy.funds, 5);
});

test("the 全场聚焦 mark follows one copy for a single battle", () => {
    const unit = operator("unit");
    let match = makeMatch({ players: 1, definition: { operatorPool: pool([unit]) } });
    const { ref } = match.players[0];
    let selected;
    for (const x of [0, 1]) {
        match = acquireChess(match, ref, normal(unit));
        const { bench } = ref.get(match).board;
        const index = bench.findIndex(Boolean);
        selected = bench[index].chess.id;
        match = board.move(match, ref, {
            from: { type: "BENCH", index },
            to: { type: "FIELD", tile: [x, 0], direction: "RIGHT" },
        });
    }
    const target = { type: "CHESS", chess: selected };
    match = installPlayerEffect(match, ref, {
        definition: {
            id: "eff_band14",
            battle: "DEPLOYED",
            inheritOnPromotion: false,
            garrison: null,
            covenant: null,
        },
        source: null,
        target,
        lifetime: "NEXT_BATTLE",
        amount: 1,
    });
    const first = lockFormation(match, 1, "TIMEOUT");
    const [player] = first.phase.plan.battles[0].participants;
    assert.deepEqual(
        player.grants.map((grant) => grant.target),
        [target],
    );
    const next = settleBatch(first, victory(first));
    const second = lockFormation(next, 2, "TIMEOUT");
    assert.deepEqual(second.phase.plan.battles[0].participants[0].grants, []);
});
