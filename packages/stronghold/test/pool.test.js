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
                operatorPrices: new Map([[unit.id, 2]]),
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
    assert.equal(refreshed.players[0].shop.operators[0].product.definition, unit);
});

test("players share a normal operator pool across loadouts and keep personal stock separate", () => {
    const elite = operator("elite", { normalId: "base", isGolden: true });
    const unit = operator("base", { promotion: { count: 3, target: elite } });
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
                [unit.id, configuration()],
                [elite.id, configuration({ skillIndex })],
                [personal.id, configuration()],
            ]),
        })),
    });
    let match = acquireChess(acquireChess(start, 0, unit), 1, unit);
    match = promoteChess(match, 0, 0);
    match = acquireChess(match, 0, personal);
    assert.deepEqual(availableOperators(match, 0), []);
    assert.deepEqual(
        availableOperators(match, 1).map((entry) => entry.definition),
        [personal],
    );

    const locked = lockFormation(promoteChess(match, 1, 0), 1, "TIMEOUT");
    const plans = locked.phase.plan.battles;
    assert.deepEqual(
        plans.map(
            ({ participants }) =>
                participants[0].chess.find((item) => item.isGolden).configuration.skillIndex,
        ),
        [1, 2],
    );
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
                            assert.equal(remaining(match.equipmentPool, drum.id), 1);
                            return match;
                        },
                    },
                ],
            },
        },
    });
    const held = acquireEquipment(start, 1, drum, "POOL");
    const drawn = acquireEquipment(held, 0, drum, "POOL");
    assert.equal(remaining(drawn.equipmentPool, drum.id), 0);
    const merged = acquireEquipment(drawn, 0, drum, "GRANT");
    assert.equal(merged.players[0].inventory.equipment[0].definition, drum.upgrade);
});
