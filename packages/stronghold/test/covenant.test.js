import assert from "node:assert/strict";
import { test } from "node:test";
import { replaceIn } from "arkbattle/core/common/object.js";
import { czerny, investor, leithanienDrum } from "arkbattle-stronghold/content";
import {
    acquireChess,
    board,
    grantLayers,
    lockFormation,
    setConversionContribution,
    removeConversionContribution,
    settleBatch,
} from "arkbattle-stronghold/core";
import { makeMatch, normal, operator, pool, victory } from "./helpers.js";

test("Investor needs three distinct operators on the bench to double Czerny's drums", () => {
    const [a, b, c] = ["4_19", "5_19", "5_21"].map((id) =>
        operator(`chess_char_${id}_a`, { covenants: [investor.id] }),
    );
    const start = makeMatch({
        players: 1,
        definition: { operatorPool: pool([a, b, c, czerny]), covenants: [investor] },
    });
    const { ref } = start.players[0];
    for (const [third, expected] of [
        [a, leithanienDrum.normal],
        [c, leithanienDrum.golden],
    ]) {
        let match = start;
        for (const unit of [a, b, third, czerny]) {
            match = acquireChess(match, ref, normal(unit));
        }
        const drums = ref.get(match).board.backpack.filter(Boolean);
        assert.deepEqual(
            drums.map((item) => item.get(match).form),
            [expected],
        );
    }
});

test("Investor counts the remaining allies between consuming Tin Man and granting his elite", () => {
    // 联机合成实测及 garrison_120 的两份黑板见 docs/research/evidence/stronghold-mechanisms-20261229/investor.md。
    const permanent = { kind: "permanent", allowInactive: true, budget: null };
    function gain(id, amount) {
        return {
            id,
            location: "BOARD_AND_BENCH",
            initialize: () => ({}),
            onGain: (match, self) =>
                grantLayers(match, self.ref.host.player, [investor.id], amount, permanent),
        };
    }
    const tin = operator("chess_char_2_15_a", {
        tier: 2,
        covenants: [investor.id],
        garrisons: [gain("garrison_120_a", 4)],
        golden: { id: "chess_char_2_15_b", garrisons: [gain("garrison_120_b", 8)] },
    });
    const allies = ["4_19", "5_19", "5_21"].map((id) =>
        operator(`chess_char_${id}_a`, { covenants: [investor.id] }),
    );
    const start = makeMatch({
        definition: { operatorPool: pool([...allies, tin]), covenants: [investor] },
    });
    const player = start.players[0].ref;
    for (const [count, expected] of [
        [2, 8],
        [3, 24],
    ]) {
        let pair = start;
        for (const unit of [...allies.slice(0, count), tin, tin]) {
            pair = acquireChess(pair, player, normal(unit));
        }
        const balance = (state) => player.get(state).covenants.get(investor.id).permanent;
        pair = grantLayers(pair, player, [investor.id], 100 - balance(pair), permanent);
        const promoted = acquireChess(pair, player, normal(tin));
        assert.equal(balance(promoted) - balance(pair), expected);
    }
});

test("Ursus converts two layers only while the carrier is deployed", () => {
    // V3_1_1 garrison_184_a 的条件为 character_target_inboard。
    const conversion = {
        id: "garrison_184_a",
        location: "BOARD",
        initialize: () => ({}),
        onEnable(match, self) {
            const { player, id } = self.ref.host;
            const next = setConversionContribution(player.get(match), "URSUS", {
                id: `garrison_184_a/${id}`,
                group: null,
                value: () => 2,
            });
            return replaceIn(match, ["players", player.index], next);
        },
        onDisable(match, self) {
            const { player, id } = self.ref.host;
            const next = removeConversionContribution(
                player.get(match),
                "URSUS",
                `garrison_184_a/${id}`,
            );
            return replaceIn(match, ["players", player.index], next);
        },
    };
    const units = [
        operator("chess_char_1_01_a", { covenants: ["URSUS"], garrisons: [conversion] }),
        ...["1_16", "4_03", "4_04"].map((id) =>
            operator(`chess_char_${id}_a`, { covenants: ["URSUS"] }),
        ),
    ];
    const ursus = { id: "URSUS", tiers: [{ count: 3 }, { count: 6 }] };
    let match = makeMatch({
        players: 1,
        definition: { operatorPool: pool(units), covenants: [ursus] },
    });
    const { ref } = match.players[0];
    for (const [x, unit] of units.entries()) {
        match = acquireChess(match, ref, normal(unit));
        const index = ref.get(match).board.bench.findIndex(Boolean);
        match = board.move(match, ref, {
            from: { type: "BENCH", index },
            to: { type: "FIELD", tile: [x, 0], direction: "RIGHT" },
        });
    }
    const [carrier] = ref.get(match).board.placements;
    const withdrawn = board.move(match, ref, {
        from: { type: "FIELD", placement: carrier.ref.id },
        to: { type: "BENCH", index: 0 },
    });
    for (const [state, expected] of [
        [match, 2],
        [withdrawn, 0],
    ]) {
        const battle = lockFormation(state, 1, "TIMEOUT");
        const result = victory(battle);
        const layers = result.battles[0].players[0].covenants.find((c) => c.id === "URSUS");
        layers.temporary = 4;
        const next = settleBatch(battle, result);
        const balance = ref.get(next).covenants.get("URSUS");
        assert.equal(balance.permanent, expected);
        assert.equal(balance.temporary, 0);
    }
});
