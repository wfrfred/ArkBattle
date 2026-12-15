// Contract: [Deadeye trait and module](../../../../../../../docs/content/operators/sniper/deadeye/andreana.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/sniper/deadeye/andreana/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/deadeye/andreana/unit.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: {id: "uniequip_002_cuttle", level: 1} };

test("Deadeye prefers lower defense and DEA-X scales the resulting damage with distance", () => {
    const p = resolve(configuration, tables);
    const actor = placeOperator(battle(), create(p), [1, 1]);
    const nearTarget = target(actor.state, [2, 1], {vitality: vitality(10000, {defense: attribute(100)})});
    const farTarget = target(nearTarget.state, [4, 1], {vitality: vitality(10000, {defense: attribute(50)})});
    const state = advanceUntil(farTarget.state, current => current.events.some(event => event.type === "DAMAGE"), 180);
    const hit = state.events.find(event => event.type === "DAMAGE");
    assert.equal(hit.targetUnitId, farTarget.ref.id);
    near(hit.amount, (p.attributes.attack - 50) * (1 + p.distance.ratio * (3 - p.distance.minimum) / (p.distance.maximum - p.distance.minimum)));
});
