// Contract: [Content shared factories](../../../docs/architecture/content.md#core-标准机制与-content-共享工厂).
import assert from "node:assert/strict";
import { test } from "node:test";
import { execute, select } from "../../../dist/content/common/actions/chain.js";
import * as damage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import { chain } from "../../../dist/core/common/collection/order.js";
import { all, remove } from "../../../dist/core/unit/index.js";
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

test("a configured chain locks a unique ordered path and advances each output with its slot multiplier", () => {
    const source = candidate(battle(), [0, 1], 0, "ALLY");
    const first = candidate(source.state, [1, 1], 2);
    const nearer = candidate(first.state, [1.3, 1], -1);
    const second = candidate(nearer.state, [2, 1], 1);
    const third = candidate(second.state, [3, 1], 0);
    const fourth = candidate(third.state, [4, 1], 2);
    const ally = candidate(fourth.state, [1.1, 1], 2, "ALLY");
    const initial = ally.state;
    const eligible = targeting.damage(source.ref.get(initial))(initial);
    const range = [{ type: "CIRCLE", offset: [0, 0], radius: 1 }];

    const locked = select(first.ref.get(initial), {
        maxTargets: 3,
        candidates: previous => all(initial).filter(eligible).filter(targeting.inRange(previous.position, range)),
        compare: previous => chain(targeting.taunt(initial), targeting.distance(previous.position)),
    });
    assert.deepEqual(locked, [first.ref, second.ref, third.ref].map(target => ({ target, free: false })));

    const calls = [];
    const final = execute(initial, locked, 0.5, (state, recipient, multiplier) => {
        calls.push([recipient, multiplier]);
        const request = damage.createRequest({ attackHit: null,
            source: source.ref, target: recipient, applyWay: "RANGED",
            parameters: { type: "TRUE", attack: { power: 100, multiplier } },
        });
        state = damage.applyDamage(request, damage.calculateDamage(state, request, null), null).state;
        return recipient === first.ref ? remove(state, second.ref, { reason: "SCRIPT" }) : state;
    });

    assert.deepEqual(calls, [[first.ref, 1], [second.ref, 0.5], [third.ref, 0.25]]);
    assert.equal(second.ref.get(final), undefined);
    assert.deepEqual(final.events.filter(event => event.type === "DAMAGE").map(event => [event.targetUnitId, event.amount]), [
        [first.ref.id, 100], [third.ref.id, 25],
    ]);
});

test("a locked free segment does not spend a target slot or attenuate the next output", () => {
    const first = candidate(battle(), [1, 1], 0);
    const free = candidate(first.state, [2, 1], 0);
    const third = candidate(free.state, [3, 1], 0);
    const beyond = candidate(third.state, [4, 1], 0);
    const initial = beyond.state;
    const range = [{ type: "CIRCLE", offset: [0, 0], radius: 1 }];
    const evaluated = [];

    const locked = select(first.ref.get(initial), {
        maxTargets: 2,
        candidates: previous => all(initial).filter(targeting.inRange(previous.position, range)),
        compare: previous => targeting.distance(previous.position),
        freeSegment: target => {
            evaluated.push(target.ref);
            return target.ref === free.ref || target.ref === beyond.ref;
        },
    });
    assert.deepEqual(evaluated, [first.ref, free.ref, third.ref]);
    assert.deepEqual(locked, [
        { target: first.ref, free: false },
        { target: free.ref, free: true },
        { target: third.ref, free: false },
    ]);

    const calls = [];
    const final = execute(initial, locked, 0.5, (state, recipient, multiplier) => {
        calls.push([recipient, multiplier]);
        return recipient === first.ref ? remove(state, free.ref, { reason: "SCRIPT" }) : state;
    });
    assert.deepEqual(calls, [[first.ref, 1], [free.ref, 0.5], [third.ref, 0.5]]);
    assert.deepEqual(evaluated, [first.ref, free.ref, third.ref]);
    assert.equal(free.ref.get(final), undefined);
});
