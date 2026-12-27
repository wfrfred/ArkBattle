import assert from "node:assert/strict";
import { test } from "node:test";
import {
    acquireChess,
    acquireEquipment,
    activeCovenants,
    benefitsFrom,
    equip,
    garrisonProgress,
    garrisonsOf,
    grantLayers,
    listCovenants,
    lockFormation,
    memberships,
    move,
    setGarrisonProgress,
    settleBatch,
} from "arkbattle-stronghold/core";
import { equipment, makeMatch, operator, pool, victory } from "./helpers.js";

const permanent = { kind: "permanent", allowInactive: false, budget: null };
const temporary = { kind: "temporary", allowInactive: false, budget: null };

function deploy(match, ...ids) {
    for (const chess of ids) {
        const { bench } = match.players[0].formation;
        const index = bench.findIndex((entry) => entry?.chess === chess);
        match = move(match, 0, {
            from: { bench: index, entry: bench[index] },
            to: { tile: [chess, 0], direction: "RIGHT" },
        });
    }
    return match;
}

test("count bonuses use natural membership and extend benefits without changing identity", () => {
    const covenants = [
        {
            id: "YAN",
            tiers: [{ count: 2 }],
            contributions: { countBonus: [() => 1] },
        },
        { id: "AEGIR", tiers: [{ count: 1 }] },
        {
            id: "HARMONY",
            tiers: [{ count: 1 }],
            extendsBenefits: ({ source, chess }) => source.members.includes(chess.id),
            contributions: {
                countBonus: [
                    (_, { target }) =>
                        target.definition.id === "YAN" && target.naturalCount > 0 ? 1 : 0,
                ],
            },
        },
    ];
    const elite = operator("elite", { normalId: "a", isGolden: true, covenants: ["YAN"] });
    const a = operator("a", { covenants: ["YAN"], promotion: { count: 3, target: elite } });
    const b = operator("b", { covenants: ["HARMONY"] });
    const c = operator("c", { covenants: ["AEGIR"] });
    let match = makeMatch({ definition: { covenants, operatorPool: pool([a, b, c]) } });
    for (const unit of [a, elite, b, c]) {
        match = acquireChess(match, 0, unit);
    }
    match = deploy(match, 0, 1, 2);

    const [yan, aegir] = listCovenants(match, 0);
    assert.deepEqual(yan.members, [0, 1]);
    assert.deepEqual([yan.naturalCount, yan.count, yan.tier], [1, 2, 1]);
    assert.equal(aegir.count, 0);
    assert.equal(benefitsFrom(match, 0, 2, "YAN"), true);
    assert.equal(benefitsFrom(match, 0, 2, "AEGIR"), false);
    assert.deepEqual(memberships(match, 0, 2), ["HARMONY"]);
    assert.deepEqual(activeCovenants(match, 1), []);
});

test("equipment grants an ordered identity while a custom count grants no benefit", () => {
    const covenants = [
        { id: "YAN", area: "BOARD_AND_BENCH", tiers: [{ count: 1, maxCount: 1 }] },
        {
            id: "MASTERY",
            tiers: [{ count: 2 }],
            counts: (_, { chess }) => chess.definition.isGolden,
            countKey: (_, { chess }) => chess.id,
        },
    ];
    const elite = operator("elite", { normalId: "a", isGolden: true, covenants: ["KJERAG"] });
    const a = operator("a", { covenants: ["KJERAG"], promotion: { count: 3, target: elite } });
    const b = operator("b", { covenants: ["YAN"] });
    let match = makeMatch({ definition: { covenants, operatorPool: pool([a, b]) } });
    match = acquireChess(match, 0, elite);
    match = acquireChess(match, 0, elite);
    match = deploy(match, 0, 1);
    match = acquireEquipment(match, 0, equipment("badge", { memberships: () => ["YAN"] }), "GRANT");
    match = equip(match, 0, 0, 1, 0);
    assert.deepEqual(memberships(match, 0, 0), ["KJERAG"]);
    assert.deepEqual(memberships(match, 0, 1), ["KJERAG", "YAN"]);
    assert.equal(benefitsFrom(match, 0, 1, "YAN"), true);
    assert.equal(benefitsFrom(match, 0, 1, "MASTERY"), false);

    match = acquireChess(match, 0, b);
    const [yan, mastery] = listCovenants(match, 0);
    assert.deepEqual([yan.count, yan.tier], [2, 0]);
    assert.deepEqual([mastery.count, mastery.tier], [2, 1]);
});

test("nested grants see committed milestones and re-crossing only repeats intervals", () => {
    const events = [];
    const covenant = {
        id: "FORESIGHT",
        tiers: [{ count: 0 }, { count: 0, layers: 3 }],
        milestones: [3, 2],
        rewardInterval: 1,
        hooks: {
            layersChanged: [
                {
                    invoke(match, { player, covenant, newMilestones, crossings, after }) {
                        assert.deepEqual(match.players[player].covenants.get(covenant), after);
                        events.push([crossings, newMilestones]);
                        return newMilestones.length
                            ? grantLayers(match, player, [covenant], 1, permanent)
                            : match;
                    },
                },
            ],
        },
    };
    const initial = makeMatch({ players: 1, definition: { covenants: [covenant] } });
    const earned = grantLayers(initial, 0, ["FORESIGHT"], 3, temporary);
    assert.equal(activeCovenants(earned, 0)[0].tier, 2);
    const locked = lockFormation(earned, earned.round, "TIMEOUT");
    const next = settleBatch(locked, victory(locked));
    assert.equal(activeCovenants(next, 0)[0].tier, 1);
    grantLayers(next, 0, ["FORESIGHT"], 2, permanent);
    assert.deepEqual(events, [
        [3, [3, 2]],
        [1, []],
        [2, []],
    ]);
});

test("only settlement can grant after lock and conversion uses the remaining temporary layers", () => {
    const covenant = {
        id: "URSUS",
        tiers: [{ count: 1 }],
        milestones: [1, 4],
        contributions: {
            conversion: [
                () => 2,
                (match, { player, covenant }) =>
                    Math.floor(match.players[player].covenants.get(covenant).temporary / 2),
            ],
        },
        hooks: {
            battleSettled: [
                {
                    invoke(match, { player, covenant }) {
                        assert.deepEqual(covenant.newMilestones, [4]);
                        return grantLayers(match, player, [covenant.id], 1, permanent);
                    },
                },
            ],
        },
    };
    const unit = operator("a", { covenants: ["URSUS"] });
    const initial = makeMatch({
        players: 1,
        definition: { covenants: [covenant], operatorPool: pool([unit]) },
    });
    const bench = acquireChess(initial, 0, unit);
    assert.equal(grantLayers(bench, 0, ["URSUS"], 1, permanent), bench);
    const earned = grantLayers(bench, 0, ["URSUS"], 1, { ...permanent, allowInactive: true });
    const locked = lockFormation(deploy(earned, 0), earned.round, "TIMEOUT");
    assert.equal(grantLayers(locked, 0, ["URSUS"], 1, permanent), locked);
    const result = victory(locked);
    const [battle] = result.battles;
    const covenants = [{ id: "URSUS", permanent: 1, temporary: 4 }];
    const next = settleBatch(locked, {
        ...result,
        battles: [{ ...battle, players: [{ ...battle.players[0], covenants }] }],
    });
    assert.deepEqual(next.players[0].covenants.get("URSUS"), {
        permanent: 5,
        temporary: 0,
        claimedMilestones: new Set([1, 4]),
    });
});

test("one binding pays the largest receipt once before either target responds", () => {
    const responses = [];
    const hooks = {
        layersChanged: [
            {
                accepts: (_, { after }) => after.permanent === 999,
                invoke(match, { player, covenant }) {
                    responses.push(covenant);
                    assert.equal(garrisonsOf(match, player, 0)[0].progress, 3);
                    assert.equal(match.players[player].covenants.get("YAN").permanent, 999);
                    assert.equal(match.players[player].covenants.get("AEGIR").permanent, 999);
                    return match;
                },
            },
        ],
    };
    const covenants = ["YAN", "AEGIR"].map((id) => ({ id, tiers: [{ count: 1 }], hooks }));
    const source = operator("a", {
        covenants: ["YAN", "AEGIR"],
        garrisons: [{ id: "limited", location: "BOARD" }],
    });
    const initial = makeMatch({ definition: { covenants, operatorPool: pool([source]) } });
    let match = deploy(acquireChess(initial, 0, source), 0);
    const binding = { player: 0, source: garrisonsOf(match, 0, 0)[0].source };
    const budget = {
        partial: true,
        charge: "RECEIVED",
        remaining: (match) => 5 - garrisonProgress(match, binding),
        consume: (match, player, amount) =>
            setGarrisonProgress(match, binding, garrisonProgress(match, binding) + amount),
    };
    match = grantLayers(match, 0, ["YAN"], 998, permanent);
    match = grantLayers(match, 0, ["YAN"], 2, temporary);
    match = grantLayers(match, 0, ["AEGIR"], 996, permanent);
    match = grantLayers(match, 0, ["AEGIR", "YAN", "AEGIR"], 8, { ...permanent, budget });
    assert.deepEqual(responses, ["YAN", "AEGIR"]);
    assert.equal(listCovenants(match, 0)[0].layers, 999);
    assert.equal(grantLayers(match, 0, ["YAN"], 1, { ...permanent, budget }), match);
});
