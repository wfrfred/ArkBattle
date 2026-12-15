// Contract: [Multi-target medic](../../../../../../../docs/content/operators/medic/multi-target-medic/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { target, placeOperator, advanceUntil } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";

import { resolve as nightingale } from "../../../../../dist/content/operators/medic/multi-target-medic/nightingale/parameters.js";
import { create as createNightingale } from "../../../../../dist/content/operators/medic/multi-target-medic/nightingale/unit.js";

function firstHeal(definition) {
    const host = placeOperator(battle(), definition, [1, 1]);
    let state = host.state;
    const refs = [];
    for (const [i, position] of [
        [0, [1, 0]],
        [1, [1, 2]],
        [2, [2, 0]],
        [3, [2, 2]],
        [4, [2, 1]],
    ]) {
        const friend = target(state, position, { side: { value: "ALLY" } });
        refs.push(friend.ref);
        const request = damage.createRequest({
            attackHit: null,
            source: null,
            target: friend.ref,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power: 1000 * (i + 1) } },
        });
        state = damage.deal(friend.state, request).state;
    }
    state = advanceUntil(state, (current) => current.events.some((e) => e.type === "HEAL"), 180);
    return {
        healed: state.events.filter((e) => e.type === "HEAL").map((e) => e.targetUnitId),
        ordered: refs.reverse().map((ref) => ref.id),
    };
}

test("Multi-target medic selects at most three of the most injured allies", () => {
    const p = resolve(
        {
            elite: 2,
            level: 80,
            potential: 1,
            trust: 100,
            skillIndex: 1,
            skillLevel: 10,
            module: null,
        },
        tables,
    );
    const { healed, ordered } = firstHeal(create(p));
    assert.deepEqual(healed, ordered.slice(0, 3));
});

test("RIN-Y extends the ordinary heal to the fourth lowest HP ratio", () => {
    const p = nightingale(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_003_cgbird", level: 1 },
        },
        tables,
    );
    const { healed, ordered } = firstHeal(createNightingale(p));
    assert.deepEqual(healed, ordered.slice(0, 4));
});
