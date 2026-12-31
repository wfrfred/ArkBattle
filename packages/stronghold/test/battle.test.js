import assert from "node:assert/strict";
import { test } from "node:test";
import { lockFormation, settleBatch } from "arkbattle-stronghold/core";
import { makeMatch, victory } from "./helpers.js";

test("特异 II pays the assisting player who defeats the toy, while a leak costs its original owner", () => {
    const toy = {
        enemy: "enemy_10018_sgrobh",
        bounty: { id: "enemyeffect_20_4", player: 0, condition: "DEFEAT", reward: 2 },
    };
    const enemies = new Map([[0, [toy]]]);
    const start = makeMatch({ definition: { rounds: [{ enemies }, { enemies, income: 5 }] } });
    const normal = lockFormation(start, 1, "TIMEOUT");
    const result = victory(normal);
    const [front] = result.battles;
    const { id } = front.enemies[0];
    front.players[0].perfect = false;
    front.enemies[0] = { id, type: "LEAKED", lifeLoss: 1 };

    const assist = settleBatch(normal, result);
    const rescue = victory(assist);
    const saved = settleBatch(assist, rescue);
    assert.deepEqual(
        saved.players.map((p) => p.economy.funds),
        [5, 7],
    );
    assert.equal(saved.players[0].lifePoints, 10);

    rescue.battles[0].players[0].perfect = false;
    rescue.battles[0].enemies[0] = { id, type: "LEAKED", lifeLoss: null };
    const missed = settleBatch(assist, rescue);
    assert.deepEqual(
        missed.players.map((p) => p.lifePoints),
        [9, 10],
    );
    assert.deepEqual(
        missed.players.map((p) => p.economy.funds),
        [5, 5],
    );
});

test("two paired fronts share one final boss", () => {
    const start = makeMatch({
        players: 4,
        definition: { rounds: [{ boss: { type: "FINAL", id: "final" } }] },
    });
    const final = lockFormation(start, 1, "TIMEOUT");
    const result = victory(final);
    assert.deepEqual(
        final.phase.plan.battles.map((b) => b.participants.length),
        [2, 2],
    );
    assert.equal(result.sharedObjectives.length, 1);
    assert.equal(settleBatch(final, result).phase.outcome.cleared, true);
    result.sharedObjectives[0].remainingLife = 1;
    assert.equal(settleBatch(final, result).phase.outcome.cleared, false);
});
