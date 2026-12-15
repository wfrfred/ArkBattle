// Contract: [Earthshaker](../../../../../../../docs/content/operators/guard/earthshaker/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, near, target } from "../../../../helpers/scenario.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { hp, pepe, released, x } from "./scenario.js";

test("HMR-X counts the locked primary and the ground splash list at release, before individual defenses", () => {
    const host = pepe({ module: x });
    const primary = target(host.state, [3, 1], { vitality: vitality(10000, { defense: attribute(80) }) });
    const waiting = target(primary.state, [3, 0]);
    let state = modify(waiting.state, host.ref, 5, false).state;
    state = update(advanceTo(state, 5), primary.ref, setPosition([5, 1]));
    const secondary = target(state, [5, 0], { vitality: vitality(10000, { defense: attribute(120) }) });
    const air = target(secondary.state, [5, 1], { layer: { type: "AIR" } });
    const third = target(air.state, [6, 1]);
    for (const [initial, scale] of [[air.state, 1], [third.state, 1.15]]) {
        state = advanceUntil(initial, released, 23);
        const power = resolveAttack(state, host.ref.get(state)) * scale;
        near(10000 - hp(state, primary.ref), power * 2.9 - 80);
        near(10000 - hp(state, secondary.ref), power * 1.45 - 120);
        if (initial === third.state) near(10000 - hp(state, third.ref), power * 1.45);
        assert.equal(hp(state, waiting.ref), 10000);
        assert.equal(hp(state, air.ref), 10000);
    }
});
