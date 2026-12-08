// Contract: [Splash Caster](../../../../../docs/content/operators/caster/splash-caster/splash-caster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/unit.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";

test("Splash caster follows the locked primary and strikes enemies around it outside the original range", () => {
    const parameters = resolve({
        elite: 0, level: 1, potential: 1, trust: 0,
        skillIndex: 0, skillLevel: 1, module: null,
    }, tables);
    const caster = placeOperator(battle(), create(parameters), [2, 1]);
    const primary = target(caster.state, [3, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] },
    });
    const oldNeighbor = target(primary.state, [3, 2]);
    const air = target(oldNeighbor.state, [5.8, 1], { layer: { type: "AIR" } });
    const outside = target(air.state, [6.5, 1]);
    let state = advanceUntil(outside.state,
        current => caster.ref.get(current).action.actions.get("normal-attack").execution !== null, 10);
    state = update(state, primary.ref, appear([5, 1]));
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 40);
    const hits = state.events.filter(event => event.type === "DAMAGE");
    assert.deepEqual(new Set(hits.map(hit => hit.targetUnitId)), new Set([primary.ref.id, air.ref.id]));
    for (const hit of hits) near(hit.amount, parameters.attributes.attack);
    assert.equal(oldNeighbor.ref.get(state).vitality.health.hp, 10000);
    assert.equal(outside.ref.get(state).vitality.health.hp, 10000);
});
