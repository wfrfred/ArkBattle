// Contract: [Content shared factories](../../../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attenuate, path, selectPreferUnvisited, selectUnvisited } from "../../../dist/content/common/chain.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import { all } from "../../../dist/core/unit/index.js";
import { battle } from "../../helpers/battle.js";
import { target } from "../../helpers/scenario.js";

const range = [{ type: "CIRCLE", offset: [0, 0], radius: 1 }];

test("a fixed-length unvisited path honors candidate order and attenuates each jump", () => {
    const first = target(battle(), [1, 1]);
    const third = target(first.state, [3, 1]);
    const second = target(third.state, [2, 1]);
    const fourth = target(second.state, [4, 1]);
    const candidates = all(fourth.state);
    const compare = targeting.distance(first.ref.get(fourth.state).position);
    const locked = path(first.ref.get(fourth.state), (_, history) =>
        selectUnvisited(candidates, compare, history), 3);

    assert.deepEqual(locked, [first.ref, second.ref, third.ref]);
    assert.deepEqual(attenuate(locked, 0.5), [
        { target: first.ref, multiplier: 1 },
        { target: second.ref, multiplier: 0.5 },
        { target: third.ref, multiplier: 0.25 },
    ]);
});

test("an unvisited-preferred path can revisit but cannot repeat consecutive targets", () => {
    const a = target(battle(), [2, 1]);
    const b = target(a.state, [1.3, 1]);
    const c = target(b.state, [3, 1]);
    const isolated = target(c.state, [6, 1]);
    const initial = isolated.state;
    const next = (previous, history) => selectPreferUnvisited(
        all(initial).filter(targeting.inRange(previous.position, range)),
        targeting.distance(previous.position),
        history,
    );

    assert.deepEqual(path(a.ref.get(initial), next, 4), [a.ref, b.ref, a.ref, c.ref]);
    assert.deepEqual(path(isolated.ref.get(initial), next, 4), [isolated.ref]);
});

test("a positive grant resets the remaining exemptions while zero preserves them", () => {
    const a = target(battle(), [1, 1]);
    const b = target(a.state, [2, 1]);
    const c = target(b.state, [3, 1]);
    const d = target(c.state, [4, 1]);
    const grants = new Map([[a.ref, 4], [b.ref, 2]]);
    const plan = attenuate([a.ref, b.ref, c.ref, d.ref, c.ref], 0.85, ref => grants.get(ref) ?? 0);
    assert.deepEqual(plan.map(segment => segment.multiplier), [1, 1, 1, 1, 0.85]);
});
