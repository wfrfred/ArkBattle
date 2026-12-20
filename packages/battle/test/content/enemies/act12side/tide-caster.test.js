// Contract: [Tide Caster](../../../../../../docs/content/enemies/act12side/tide-caster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceUntil, target } from "../../../helpers/scenario.js";

test("the tide caster samples the cross at arrival and derives erosion from attack", () => {
    const ally = {
        side: { value: "ALLY" },
        elemental: elemental(allyBursts),
        vitality: vitality(1000, { resistance: attribute(50) }),
    };
    const primary = target(battle(), [3, 1], ally);
    const caster = spawnEnemy(primary.state, "enemy_1161_tidmag", "WALK");
    const launched = advanceUntil(
        caster.state,
        (s) => s.events.some((e) => e.type === "ACTION_RELEASED"),
        20,
    );
    const neighbor = target(launched, [3, 2], { ...ally, layer: { type: "AIR" } });
    const diagonal = target(neighbor.state, [4, 2], ally);
    const hit = advanceUntil(diagonal.state, (s) => s.events.some((e) => e.type === "DAMAGE"), 10);
    for (const unit of [primary.ref, neighbor.ref]) {
        assert.equal(unit.get(hit).vitality.health.hp, 900);
        assert.equal(unit.get(hit).elemental.ep.EROSION, 840);
    }
    assert.equal(diagonal.ref.get(hit).vitality.health.hp, 1000);
    assert.equal(diagonal.ref.get(hit).elemental.ep.EROSION, 1000);
});
