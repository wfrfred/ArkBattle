// Contract: [Physician](../../../../../../../docs/content/operators/medic/physician/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolve } from "../../../../../dist/content/operators/medic/physician/warfarin/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/physician/warfarin/unit.js";
import { vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

test("Physician heals just the lowest HP ratio across both layers with PHY-X", () => {
    const medic = placeOperator(battle(), create(resolve({
        elite: 2, level: 80, potential: 1, skillIndex: 1, skillLevel: 10, trust: 100,
        module: { id: "uniequip_002_bldsk", level: 1 },
    }, tables)), [1, 1]);
    const side = { value: "ALLY" };
    const ground = target(medic.state, [2, 1], { side, vitality: vitality(2000) });
    const air = target(ground.state, [3, 1], { side, layer: { type: "AIR" } });
    const hurt = (state, target, power) =>
        damage(state, { source: null, target, attackHit: null, parameters: parameters(power, "TRUE") }).state;
    const state = advanceTo(hurt(hurt(air.state, ground.ref, 500), air.ref, 6000), 20);
    assert.equal(ground.ref.get(state).vitality.health.hp, 1500);
    near(air.ref.get(state).vitality.health.hp, 4000 + 1.15 * resolveAttack(state, medic.ref.get(state)));
});
