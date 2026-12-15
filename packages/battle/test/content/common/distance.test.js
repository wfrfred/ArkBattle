// Contract: [Distance damage](../../../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as distance from "../../../dist/content/common/effects/distance.js";
import { sourceOutput } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as effects from "../../../dist/core/effect/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { setPenetrationContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { setPosition, update } from "../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { advanceTo, target } from "../../helpers/scenario.js";

function track(state, source, receiver, type, power) {
    return effects.install(state, receiver, {
        id: "distance", group: null,
        initialize: current => distance.start(current, receiver),
        onTick: (current, self) => distance.advance(current, self, type, power),
        onEnd: (current, self) => distance.finish(current, self, type, power),
    }, {
        source, scopes: [], enabled: true, durable: false, resistable: false,
        expiration: { type: "INFINITE" },
    });
}

test("Distance damage keeps source output but skips penetration and consumes movement before reentrant removal", () => {
    const source = target(battle(), [0, 0], {
        side: { value: "ALLY" },
        hooks: Hooks.empty().set(sourceOutput, {
            id: "end-pull", priority: 0,
            invoke(state, _context, amount) {
                return { state: effects.remove(state, pull.value), value: amount * 1.2 };
            },
        }),
    });
    const enemy = target(source.state, [2, 0], {
        vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
    });
    const state = update(enemy.state, source.ref, setPenetrationContribution("ARTS", "proportional", {
        id: "pierce", group: null, value: [modifier({ addition: 0.5 })],
    }));
    const pull = track(state, source.ref, enemy.ref, "ARTS", 800);
    const moved = update(pull.state, enemy.ref, setPosition([1, 0]));
    const before = advanceTo(moved, 2);
    assert.equal(enemy.ref.get(before).vitality.health.hp, 10000);
    const after = advanceTo(before, 3);
    assert.equal(pull.value.get(after), undefined);
    assert.equal(enemy.ref.get(after).vitality.health.hp, 9520);
});

test("A jump over four tiles resets the baseline and the final partial interval still deals damage", () => {
    const enemy = target(battle(), [0, 0]);
    const wound = track(enemy.state, null, enemy.ref, "TRUE", 1200);
    let state = advanceTo(update(wound.state, enemy.ref, setPosition([5, 0])), 3);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = update(state, enemy.ref, setPosition([5.5, 0]));
    state = effects.remove(state, wound.value);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 9400);
});
