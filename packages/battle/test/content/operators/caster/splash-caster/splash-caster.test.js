// Contract: [Splash Caster](../../../../../../../docs/content/operators/caster/splash-caster/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/splash-caster/ripresa/unit.js";
import { resolve as resolveDusk } from "../../../../../dist/content/operators/caster/splash-caster/dusk/parameters.js";
import { create as createDusk } from "../../../../../dist/content/operators/caster/splash-caster/dusk/unit.js";
import { phaseRange } from "../../../../../dist/content/operators/common/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceUntil,
    chargeAndRequest,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";

test("Splash caster follows the locked primary and strikes enemies around it outside the original range", () => {
    const parameters = resolve(
        {
            elite: 0,
            level: 1,
            potential: 1,
            trust: 0,
            skillIndex: 0,
            skillLevel: 1,
            module: null,
        },
        tables,
    );
    const caster = placeOperator(battle(), create(parameters), [2, 1]);
    const primary = target(caster.state, [3, 1], {
        targetable: {
            category: "DEFAULT",
            hatred: "ROUTE_DISTANCE",
            taunt: attribute(2, -2, 2),
            restrictions: [],
        },
    });
    const oldNeighbor = target(primary.state, [3, 2]);
    const air = target(oldNeighbor.state, [5.8, 1], { layer: { type: "AIR" } });
    const outside = target(air.state, [6.5, 1]);
    let state = advanceUntil(
        outside.state,
        (current) => caster.ref.get(current).action.actions.get("normal-attack").execution !== null,
        10,
    );
    state = update(state, primary.ref, appear([5, 1]));
    state = advanceUntil(
        state,
        (current) => current.events.some((event) => event.type === "DAMAGE"),
        40,
    );
    const hits = state.events.filter((event) => event.type === "DAMAGE");
    assert.deepEqual(
        new Set(hits.map((hit) => hit.targetUnitId)),
        new Set([primary.ref.id, air.ref.id]),
    );
});

test("SPC-X extends primary reach, yields to the active skill and restores the default override", () => {
    const p = resolveDusk(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 200,
            skillIndex: 1,
            skillLevel: 10,
            module: { id: "uniequip_002_dusk", level: 1 },
        },
        tables,
    );
    const caster = placeOperator(battle(), createDusk(p), [2, 1]);
    const unit = caster.ref.get(caster.state);
    assert.deepEqual(phaseRange(unit), p.range);
    assert.equal(
        phaseRange(unit).some(([x]) => x === 3),
        false,
    );
    assert.ok(unit.range.tiles.some(([x, y]) => x === 3 && y === 0));
    const active = chargeAndRequest(caster.state, caster.ref, p.skill.cost);
    assert.ok(caster.ref.get(active).range.tiles.some(([x, y]) => x === 3 && y === 1));
    const end = skills.finish(active, skills.ref(caster.ref.get(active).skill.activation));
    assert.deepEqual(caster.ref.get(end).range.tiles, unit.range.tiles);
});
