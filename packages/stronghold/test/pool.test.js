import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    availableOperators,
    lockFormation,
    promoteChess,
    purchase,
    quotePurchase,
    quoteRefresh,
    refreshShop,
    remaining,
    sellChess,
    startMatch,
} from "arkbattle-stronghold/core";
import {
    configuration,
    equipment,
    makeMatch,
    matchDefinition,
    opening,
    operator,
    pool,
} from "./helpers.js";

test("two shops can sell the last copy and new rolls wait until the excess is returned", () => {
    const unit = operator("shared");
    const start = opening({
        definition: {
            operatorPool: pool([unit], 1),
            shop: {
                levels: [{ operatorSlots: 1, equipmentSlots: 0, upgradePrice: null }],
                operatorPrices: new Map([[unit, 2]]),
            },
        },
    });
    const [a, b] = start.players.map(({ shop }, player) =>
        quotePurchase(start, player, shop.operators[0].id),
    );
    const first = purchase(start, 0, a);
    assert.equal(quoteRefresh(first, 0, "MANUAL"), null);
    const second = purchase(first, 1, b);
    assert.equal(second.players[1].inventory.chess.size, 1);

    const oneReturned = sellChess(second, 0, 0);
    assert.equal(quoteRefresh(oneReturned, 0, "MANUAL"), null);
    const bothReturned = sellChess(oneReturned, 1, 0);
    const refreshed = refreshShop(bothReturned, 0, quoteRefresh(bothReturned, 0, "MANUAL"));
    assert.equal(refreshed.players[0].shop.operators[0].definition, unit);
});

test("players share a normal operator pool across loadouts and keep personal stock separate", () => {
    const unit = operator("base", {
        golden: { id: "elite", requiredCopies: 3, garrisons: [{ id: "elite-trait" }] },
    });
    const personal = operator("custom");
    const start = startMatch({
        matchId: "loadouts",
        seed: 3,
        definition: matchDefinition({ operatorPool: pool([unit], 4) }),
        players: [1, 2].map((skillIndex) => ({
            personalPool: pool([personal], 1),
            lifePoints: 10,
            strategy: { id: "standard", initialCommand: null },
            loadouts: new Map([
                [unit.normal, configuration()],
                [unit.golden, configuration({ skillIndex })],
                [personal.normal, configuration()],
            ]),
        })),
    });
    let match = acquireChess(acquireChess(start, 0, unit, "NORMAL"), 1, unit, "NORMAL");
    match = promoteChess(match, 0, 0);
    match = acquireChess(match, 0, personal, "NORMAL");
    assert.deepEqual(availableOperators(match, 0), []);
    assert.deepEqual(
        availableOperators(match, 1).map((entry) => entry.definition),
        [personal],
    );

    const locked = lockFormation(promoteChess(match, 1, 0), 1, "TIMEOUT");
    const plans = locked.phase.plan.battles;
    const elites = plans.map(({ participants }) =>
        participants[0].chess.find((item) => item.isGolden),
    );
    assert.deepEqual(
        elites.map((item) => item.configuration.skillIndex),
        [1, 2],
    );
    assert.equal(elites[0].definitionId, unit.golden.id);
    assert.equal(elites[0].garrisons[0].definitionId, "elite-trait");
});

test("merging a gift with a drawn item releases only the drawn copy before the merge hook", () => {
    const drum = equipment("drum", { upgrade: equipment("gold") });
    const start = makeMatch({
        definition: { equipmentPool: pool([drum], 2) },
        strategy: {
            id: "check",
            initialCommand: null,
            hooks: {
                equipmentMerged: [
                    {
                        invoke: (match) => {
                            assert.equal(remaining(match.equipmentPool, drum), 1);
                            return match;
                        },
                    },
                ],
            },
        },
    });
    const held = acquireEquipment(start, 1, drum, "POOL");
    const drawn = acquireEquipment(held, 0, drum, "POOL");
    assert.equal(remaining(drawn.equipmentPool, drum), 0);
    const merged = acquireEquipment(drawn, 0, drum, "GRANT");
    assert.equal(merged.players[0].inventory.equipment[0].definition, drum.upgrade);
});

test("pool counts use definition identity even when ids match", () => {
    const unit = operator("base", { golden: { id: "elite", requiredCopies: 2 } });
    const start = makeMatch({ definition: { operatorPool: pool([unit], 4) } });
    assert.throws(() => remaining(start.operatorPool, { ...unit }), RangeError);
    const match = acquireChess(start, 0, unit, "GOLDEN");
    assert.equal(remaining(match.operatorPool, unit), 1);
    assert.equal(remaining(sellChess(match, 0, 0).operatorPool, unit), 4);
});

test("visible operator forms and equipment need unambiguous ids", () => {
    const unit = operator("base", { golden: { id: "elite", requiredCopies: 3 } });
    assert.throws(
        () =>
            makeMatch({
                definition: { operatorPool: pool([unit]) },
                personalPool: pool([operator("elite")]),
            }),
        /operator forms require unique/,
    );
    assert.throws(
        () =>
            makeMatch({
                definition: { equipmentPool: pool([equipment("drum"), equipment("drum")]) },
            }),
        /equipment definitions require unique/,
    );
});
