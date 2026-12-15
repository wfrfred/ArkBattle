// Contract: [Flinger](../../../../../../../docs/content/operators/sniper/flinger/README.md).
import { resolve as resolveRosmontis } from "../../../../../dist/content/operators/sniper/flinger/rosmontis/parameters.js";
import { create as createRosmontis } from "../../../../../dist/content/operators/sniper/flinger/rosmontis/unit.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/unit.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("BOM-X adds a second aftershock to the later independent splash at the arrival position", () => {
    const config = resolve(
        {
            elite: 2,
            level: 80,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_002_greyy2", level: 1 },
        },
        tables,
    );
    const source = placeOperator(battle(), create(config), [1, 1]);
    const initial = target(source.state, [2, 1]);
    let state = advanceUntil(
        initial.state,
        (value) => value.events.some((event) => event.type === "DAMAGE"),
        60,
    );
    const main = state.events.filter((event) => event.type === "DAMAGE");
    assert.deepEqual(
        main.map((event) => event.targetUnitId),
        [initial.ref.id],
    );
    near(main[0].amount, config.attributes.attack);
    state = remove(state, initial.ref, { reason: "SCRIPT" });
    const newcomer = target(state, [2, 1]);
    const air = target(newcomer.state, [2, 1], { layer: { type: "AIR" } });
    state = advanceUntil(
        air.state,
        (value) => value.events.some((event) => event.type === "DAMAGE"),
        10,
    );
    const after = state.events.filter((event) => event.type === "DAMAGE");
    assert.deepEqual(
        after.map((event) => event.targetUnitId),
        [newcomer.ref.id, newcomer.ref.id],
    );
    for (const event of after)
        near(event.amount, config.attributes.attack * config.aftershocks.scale);
    assert.equal(after[0].tick - main[0].tick, 5);
});

test("BOM-X total-count attacks lock the first center and search again between successive aftershocks", () => {
    const config = resolveRosmontis(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 1,
            module: { id: "uniequip_002_rosmon", level: 2 },
        },
        tables,
    );
    const source = placeOperator(battle(), createRosmontis(config), [1, 1]);
    const original = target(source.state, [3, 1]);
    const hits = (state) => state.events.filter((event) => event.type === "DAMAGE");
    const first = advanceUntil(original.state, (state) => hits(state).length, 20);
    near(hits(first)[0].amount, config.attributes.attack);
    const second = target(remove(first, original.ref, { reason: "SCRIPT" }), [3, 1]);
    const echo = advanceUntil(second.state, (state) => hits(state).length, 6);
    assert.deepEqual(
        hits(echo).map((hit) => hit.targetUnitId),
        [second.ref.id],
    );
    const third = target(remove(echo, second.ref, { reason: "SCRIPT" }), [3, 1]);
    const last = advanceUntil(third.state, (state) => hits(state).length, 6);
    assert.deepEqual(
        hits(last).map((hit) => hit.targetUnitId),
        [third.ref.id],
    );
    for (const state of [echo, last]) near(hits(state)[0].amount, config.attributes.attack * 0.5);
});
