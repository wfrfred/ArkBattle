import assert from "node:assert/strict";
import { test } from "node:test";
import {
    activeCovenants,
    benefitsFrom,
    clearTemporaryLayers,
    convertTemporaryLayers,
    grantLayers,
    listCovenants,
    memberships,
    restoreCovenant,
} from "arkbattle-stronghold/core";
import { makeMatch, operator } from "./helpers.js";

function setup(covenantDefinitions, board = [], bench = []) {
    const covenants = new Set(covenantDefinitions.map((item) => item.id));
    const match = makeMatch({ definition: { covenants, covenantDefinitions } });
    const [self, other] = match.players;
    const chess = new Map(
        [...board, ...bench].map((definition, id) => [
            id,
            { id, definition, equipment: [null, null], progress: new Map(), sellPrice: 1 },
        ]),
    );
    const placements = board.map((_, id) => ({
        id,
        entry: { type: "OPERATOR", chess: id },
        direction: "RIGHT",
        tile: [id, 0],
    }));
    const slots = self.formation.bench.slice();
    bench.forEach((_, index) => {
        slots[index] = { type: "OPERATOR", chess: board.length + index };
    });
    const formation = {
        ...self.formation,
        bench: slots,
        placements,
        nextPlacementId: board.length,
    };
    const inventory = { ...self.inventory, chess, nextChessId: chess.size };
    return { ...match, players: [{ ...self, inventory, formation }, other] };
}

test("count bonuses read natural members and benefits do not confer membership", () => {
    const match = setup(
        [
            { id: "YAN", tiers: [{ count: 2 }, { count: 3 }] },
            { id: "AEGIR", tiers: [{ count: 1 }] },
            {
                id: "SWIFTNESS",
                tiers: [{ count: 1 }],
                contributions: {
                    countBonus: [
                        (_, { target }) =>
                            target.naturalCount && target.definition.id !== "SWIFTNESS" ? 1 : 0,
                    ],
                    benefit: [(_, { source, chess }) => source.members.includes(chess.id)],
                },
            },
        ],
        [
            operator("a", { covenants: ["YAN"] }),
            operator("elite", { normalId: "a", isGolden: true, covenants: ["YAN"] }),
            operator("b", { covenants: ["SWIFTNESS"] }),
        ],
        [operator("c", { covenants: ["AEGIR"] })],
    );

    const [first, absent] = listCovenants(match, 0);
    assert.deepEqual(first.members, [0, 1]);
    assert.deepEqual([first.naturalCount, first.count, first.tier], [1, 2, 1]);
    assert.equal(absent.count, 0);
    assert.equal(benefitsFrom(match, 0, 2, "YAN"), true);
    assert.equal(benefitsFrom(match, 0, 2, "AEGIR"), false);
    assert.deepEqual(memberships(match, 0, 2), ["SWIFTNESS"]);
    assert.deepEqual(activeCovenants(match, 1), []);
});

test("ordered identities stay instance-specific and counting rules can ignore labels", () => {
    const match = setup(
        [
            { id: "YAN", area: "BOARD_AND_DECK", tiers: [{ count: 1, maxCount: 1 }] },
            {
                id: "AEGIR",
                tiers: [{ count: 2 }],
                counts: (_, { chess }) => chess.definition.isGolden,
                countKey: (_, { chess }) => chess.id,
            },
        ],
        [
            operator("a", { isGolden: true, covenants: ["KJERAG", "YAN"] }),
            operator("a", { isGolden: true }),
        ],
        [operator("b", { covenants: ["YAN"] })],
    );
    const { chess } = match.players[0].inventory;
    chess.get(1).equipment[0] = {
        id: 1,
        definition: { id: "badge", covenant: "YAN", upgrade: null },
    };
    chess.get(1).equipment[1] = {
        id: 2,
        definition: { id: "copy", covenant: "YAN", upgrade: null },
    };
    assert.deepEqual(memberships(match, 0, 0), ["KJERAG", "YAN"]);
    assert.deepEqual(memberships(match, 0, 1), ["YAN"]);
    const [first, second] = listCovenants(match, 0);
    assert.equal(first.count, 2);
    assert.equal(first.active, false);
    assert.equal(second.count, 2);
    assert.equal(benefitsFrom(match, 0, 1, "AEGIR"), true);
    assert.deepEqual(
        activeCovenants(match, 0).map((item) => item.definition.id),
        ["AEGIR"],
    );
});

test("one grant commits every milestone before a nested response and re-crossing only repeats intervals", () => {
    const events = [];
    const definition = {
        id: "YAN",
        tiers: [{ count: 1 }, { count: 1, layers: 100 }],
        milestones: [80, 100],
        rewardInterval: 10,
        hooks: {
            layersChanged: [
                {
                    invoke(match, { player, covenant, newMilestones, crossings, after }) {
                        assert.deepEqual(match.players[player].covenants.get(covenant), after);
                        events.push([crossings, newMilestones]);
                        return newMilestones.length
                            ? grantLayers(match, player, covenant, 1)
                            : match;
                    },
                },
            ],
        },
    };
    const initial = setup([definition], [operator("a", { covenants: ["YAN"] })]);
    const restored = restoreCovenant(initial, 0, "YAN", {
        permanent: 78,
        temporary: 0,
        claimedMilestones: new Set(),
    });
    const earned = grantLayers(restored, 0, "YAN", 24, { kind: "temporary" });
    assert.equal(activeCovenants(earned, 0)[0].tier, 2);
    assert.equal(earned.players[0].covenants.get("YAN").permanent, 79);
    assert.equal(earned.players[1], initial.players[1]);
    const cleared = clearTemporaryLayers(earned, 0);
    assert.equal(activeCovenants(cleared, 0)[0].tier, 1);
    grantLayers(cleared, 0, "YAN", 23);
    assert.deepEqual(events, [
        [3, [80, 100]],
        [0, []],
        [3, []],
    ]);
    assert.equal(initial.players[0].covenants.size, 0);
});

test("inactive grants require opt-in and conversion never creates a grant", () => {
    let responses = 0;
    const initial = setup([
        {
            id: "YAN",
            tiers: [{ count: 1 }],
            hideLayers: true,
            hooks: {
                layersChanged: [
                    {
                        invoke(match) {
                            responses++;
                            return match;
                        },
                    },
                ],
            },
        },
    ]);
    assert.equal(grantLayers(initial, 0, "YAN", 1), initial);
    const restored = restoreCovenant(initial, 0, "YAN", {
        permanent: 10,
        temporary: 4,
        claimedMilestones: new Set(),
    });
    const converted = convertTemporaryLayers(restored, 0, "YAN", 2);
    const state = listCovenants(converted, 0)[0];
    assert.deepEqual([state.permanent, state.temporary, state.layers], [12, 2, 14]);
    const rest = convertTemporaryLayers(converted, 0, "YAN", 10);
    assert.equal(rest.players[0].covenants.get("YAN").permanent, 14);
    assert.equal(clearTemporaryLayers(rest, 0), rest);
    const full = grantLayers(converted, 0, "YAN", 1000, { allowInactive: true });
    const capped = listCovenants(full, 0)[0];
    assert.deepEqual([capped.permanent, capped.temporary, capped.layers], [999, 2, 999]);
    assert.equal(grantLayers(full, 0, "YAN", 1, { allowInactive: true }), full);
    assert.equal(responses, 1);
});

test("a shared source budget is debited once before either target responds", () => {
    const responses = [];
    const budget = {
        partial: true,
        charge: "RECEIVED",
        remaining: (match, player) => match.players[player].funds,
        consume(match, player, amount) {
            const players = match.players.slice();
            players[player] = { ...players[player], funds: players[player].funds - amount };
            return { ...match, players };
        },
    };
    const hooks = {
        layersChanged: [
            {
                invoke(match, { player, covenant }) {
                    responses.push(covenant);
                    assert.equal(match.players[player].funds, 0);
                    assert.equal(match.players[player].covenants.get("YAN").permanent, 999);
                    assert.equal(match.players[player].covenants.get("AEGIR").permanent, 20);
                    return match;
                },
            },
        ],
    };
    const initial = setup(
        ["YAN", "AEGIR"].map((id) => ({ id, tiers: [{ count: 1 }], hooks })),
        [operator("a", { covenants: ["YAN", "AEGIR"] })],
    );
    const restored = restoreCovenant(initial, 0, "YAN", {
        permanent: 998,
        temporary: 4,
        claimedMilestones: new Set(),
    });
    const earned = grantLayers(restored, 0, ["YAN", "AEGIR", "YAN"], 24, { budget });
    assert.equal(grantLayers(earned, 0, "AEGIR", 1, { budget }), earned);
    assert.deepEqual(responses, ["YAN", "AEGIR"]);
    assert.equal(listCovenants(earned, 0)[0].layers, 999);
});

test("round conversion uses the remaining temporary balance and preserves restored claims", () => {
    const initial = setup([
        {
            id: "YAN",
            tiers: [{ count: 1 }],
            milestones: [10, 12],
            contributions: {
                conversion: [
                    () => 2,
                    (match, { player, covenant }) =>
                        Math.floor(match.players[player].covenants.get(covenant).temporary / 2),
                ],
            },
            hooks: { layersChanged: [{ invoke: () => assert.fail("unexpected grant") }] },
        },
    ]);
    const previous = restoreCovenant(initial, 0, "YAN", {
        permanent: 10,
        temporary: 0,
        claimedMilestones: new Set([10]),
    });
    const settled = restoreCovenant(previous, 0, "YAN", {
        permanent: 10,
        temporary: 4,
        claimedMilestones: new Set([12]),
    });
    const next = clearTemporaryLayers(settled, 0);
    assert.deepEqual(next.players[0].covenants.get("YAN"), {
        permanent: 13,
        temporary: 0,
        claimedMilestones: new Set([10, 12]),
    });
    assert.equal(clearTemporaryLayers(next, 0), next);
});
