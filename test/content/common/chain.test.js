// Contract: [Content shared factories](../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attenuate, path, selectPreferUnvisited, selectUnvisited } from "../../../dist/content/common/chain.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import { chain } from "../../../dist/core/common/collection/order.js";
import { all } from "../../../dist/core/unit/index.js";
import { attribute } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { target } from "../../helpers/scenario.js";

function candidate(state, position, taunt, side = "ENEMY") {
    return target(state, position, {
        side: { value: side },
        targetable: {
            category: "DEFAULT", hatred: "ROUTE_DISTANCE",
            taunt: attribute(taunt, -2, 2), restrictions: [],
        },
    });
}

const range = [{ type: "CIRCLE", offset: [0, 0], radius: 1 }];

test("a fixed-length unvisited path honors candidate order and attenuates each jump", () => {
    const source = candidate(battle(), [0, 1], 0, "ALLY");
    const first = candidate(source.state, [1, 1], 2);
    const nearer = candidate(first.state, [1.3, 1], -1);
    const second = candidate(nearer.state, [2, 1], 1);
    const third = candidate(second.state, [3, 1], 0);
    const fourth = candidate(third.state, [4, 1], 2);
    const ally = candidate(fourth.state, [1.1, 1], 2, "ALLY");
    const initial = ally.state;
    const eligible = targeting.damage(source.ref.get(initial))(initial);

    const locked = path(first.ref.get(initial), (previous, history) => selectUnvisited(
        all(initial).filter(eligible).filter(targeting.inRange(previous.position, range)),
        chain(targeting.taunt(initial), targeting.distance(previous.position)),
        history,
    ), 3);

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

test("a planned exemption preserves the next two multipliers and later grants reset the allowance", () => {
    const reconstruction = target(battle(), [1, 1]);
    const a = target(reconstruction.state, [2, 1]);
    const b = target(a.state, [3, 1]);
    const c = target(b.state, [4, 1]);
    const locked = [reconstruction.ref, a.ref, b.ref, c.ref];

    const plan = [
        { target: reconstruction.ref, multiplier: 1 },
        { target: a.ref, multiplier: 1 },
        { target: b.ref, multiplier: 1 },
        { target: c.ref, multiplier: 0.85 },
    ];
    assert.deepEqual(attenuate(locked, 0.85, target => target === reconstruction.ref ? 2 : 0), plan);
    assert.deepEqual(attenuate(locked, 0.85, target => target === reconstruction.ref ? 3 : target === a.ref ? 1 : 0), plan);
});
