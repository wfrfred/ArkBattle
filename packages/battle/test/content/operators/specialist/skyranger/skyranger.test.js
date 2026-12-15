// Contract: [Cloudtrail](../../../../../../../docs/content/operators/specialist/skyranger/cloudtrail.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as layer from "../../../../../dist/core/unit/capability/layer/index.js";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import { resolve } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import { acquire, release } from "../../../../../dist/core/battle/blocking/index.js";
import { candidates, single } from "../../../../../dist/content/operators/specialist/skyranger/targeting.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { liftoff } from "../../../../../dist/core/effects/liftoff.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, advanceTo } from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";

test("Skyranger single targeting accepts air and prioritizes a blocked unit outside its range", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 5, trust: 100, module: null, skillIndex: 1, skillLevel: 10,
    }, tables);
    const host = placeOperator(battle(), create(parameters), [2,1]);
    const outside = target(host.state, [1.3,1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-2, -2, 2), restrictions: [] },
        blockable: { volume: 1, restrictions: [] },
    });
    const aircraft = target(outside.state, [3,1], {
        layer: { type: "AIR" },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] },
    });
    let state = aircraft.state;
    assert.deepEqual(single(state, host.ref.get(state)), [aircraft.ref]);
    state = acquire(state, host.ref, outside.ref);
    const selected = candidates(state, host.ref.get(state));
    assert.deepEqual(selected.blocked.map(target => target.ref).toArray(), [outside.ref]);
    assert.ok(!selected.inRange.some(target => target.ref === outside.ref));
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 80);
    assert.equal(state.events.find(e => e.type === "DAMAGE").targetUnitId, outside.ref.id);
    state = release(state, host.ref.get(state).blocker.relations);
    assert.deepEqual(single(state, host.ref.get(state)), [aircraft.ref]);
});

test("Skyranger liftoff keeps physical layer and switches blocking until landing completes", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 5, trust: 100, module: null, skillIndex: 0, skillLevel: 10,
    }, tables);
    const host = placeOperator(battle(), create(parameters), [2, 1]);
    const flying = state => forHost(state, host.ref).some(effect => effect.definition === liftoff && effect.lifecycle === "ACTIVE");
    let state = host.state;
    assert.equal(layer.resolveType(host.ref.get(state)), "GROUND");
    assert.equal(host.ref.get(state).blocker.rule.layers[0], "AIR");
    assert.ok(flying(state));
    state = advanceTo(state, state.tick + 35);
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.ok(flying(state));
    state = advanceUntil(state, current => !flying(current), 40);
    assert.equal(host.ref.get(state).blocker.rule.layers[0], "GROUND");
});
