// Contract: [Effect](../../../docs/architecture/effect.md), [Blocking](../../../docs/architecture/blocking.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import { liftoff } from "../../../dist/core/effects/liftoff.js";
import { motionTargetFreeRestriction } from "../../../dist/core/effects/visibility.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import { blocker, sides } from "../../../dist/core/unit/capability/blocking/index.js";
import { allowsRestrictions } from "../../../dist/core/unit/capability/targetable/capability.js";
import { ref } from "../../../dist/core/unit/index.js";
import { battle, get } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";

const classification = (side) => ({ type: "DEVICE", side, filterTags: [], groupTags: [] });
const creation = (definition, x = 2) => ({ definition, hooks: Hooks.empty(), position: [x, 1], initial: {} });
const enemy = (type) => creation({
    id: "enemy-" + type,
    hooks: Hooks.empty(),
    classification: classification("ENEMY"),
    layer: { type },
    blockable: { volume: 1, restrictions: [] },
    presence: {},
}, 2.1);

test("liftoff switches blocking without changing Layer, and overlapping sources do not release flying targets", () => {
    let state = battle([
        creation({
            id: "skywalker",
            hooks: Hooks.empty(),
            classification: classification("ALLY"),
            layer: { type: "GROUND" },
            targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: { default: 0, min: -2, max: 2 }, restrictions: [] },
            blocker: {
                capacity: 2, rule: blocker.ground, calculateOffset: blocking.calculateOffset,
                restrictions: [{ id: "opponents", group: null, value: sides("ENEMY") }],
            },
        }),
        enemy("GROUND"),
        enemy("AIR"),
        creation({ id: "ally", hooks: Hooks.empty(), classification: classification("ALLY"), layer: { type: "GROUND" } }),
        creation({ id: "no-layer", hooks: Hooks.empty(), classification: classification("ENEMY") }),
    ]);
    const host = ref(get(state, 0));
    const ground = ref(get(state, 1));
    const air = ref(get(state, 2));
    const ally = ref(get(state, 3));
    const unknown = ref(get(state, 4));
    const canSelect = (source, ignore) => allowsRestrictions(state, source.get(state), ignore)(host.get(state));
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, ground), host);
    const first = effects.install(state, host, liftoff, effectInitial);
    state = first.state;
    assert.equal(host.get(state).layer.type, "GROUND");
    assert.equal(host.get(state).blocker.rule, blocker.air);
    assert.equal(blocking.blockerOf(state, ground), undefined);
    assert.equal(canSelect(ground), false);
    assert.equal(canSelect(air), true);
    assert.equal(canSelect(ally), true);
    assert.equal(canSelect(unknown), false);
    assert.equal(canSelect(ground, restriction => restriction === motionTargetFreeRestriction), true);
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, air), host);
    const second = effects.install(state, host, liftoff, effectInitial);
    state = second.state;
    assert.equal(blocking.blockerOf(state, air), host);
    state = effects.remove(state, first.value);
    assert.equal(blocking.blockerOf(state, air), host);
    assert.equal(canSelect(ground), false);
    state = effects.remove(state, second.value);
    assert.equal(blocking.blockerOf(state, air), undefined);
    assert.equal(host.get(state).blocker.rule, blocker.ground);
    assert.equal(canSelect(ground), true);
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, ground), host);
});
