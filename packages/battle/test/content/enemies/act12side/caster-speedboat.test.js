// Contract: [Caster Speedboat](../../../../../../docs/content/enemies/act12side/caster-speedboat.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTerrainEffect } from "../../../../dist/content/terrain/controller.js";
import { deepsea } from "../../../../dist/content/terrain/definition.js";
import { create } from "../../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../../dist/core/battlefield/map/tiles.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { battleEffectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

test("the boat ignores deep water but the disembarking tide caster inherits only its route", () => {
    const map = battle().battlefield.map;
    const terrain = deepsea.create({
        damage: 40,
        attackSpeedModifier: -0.6,
        moveSpeedMultiplier: 0.6,
    });
    const tiles = map.tiles
        .values()
        .toArray()
        .reduce(
            (tiles, tile, index) =>
                tiles.add(
                    index === map.columns + 1 ? create({ terrain, initial: tile.state }) : tile,
                ),
            Tiles.empty(),
        );
    const initial = battle([], {
        map: { ...map, tiles },
        initialEffects: [
            { definition: createTerrainEffect(deepsea, null), ...battleEffectInitial },
        ],
    });
    const boat = spawnEnemy(initial, "enemy_1162_magmot", "WALK", { destination: null });
    const wet = advanceTo(boat.state, 10);
    assert.equal(resolveSpeed(boat.ref.get(wet)), 100);
    const sunk = remove(wet, boat.ref, { reason: "DEATH", killer: null });
    assert.equal(all(advanceTo(sunk, 34)).toArray().length, 0);
    const after = advanceTo(sunk, 44);
    const [caster] = all(after);
    assert.equal(caster.definition.id, "enemy_1161_tidmag");
    near(resolveSpeed(caster), 40);
});

test("the boat needs a ground target but its cross also inflicts erosion in the air", () => {
    const boat = spawnEnemy(battle(), "enemy_1162_magmot", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const air = target(boat.state, [3, 1], { ...ally, layer: { type: "AIR" } });
    const idle = advanceTo(air.state, 35);
    assert.equal(air.ref.get(idle).vitality.health.hp, 10000);
    const ground = target(idle, [4, 1], ally);
    const hit = advanceUntil(ground.state, (s) => s.events.some((e) => e.type === "DAMAGE"), 35);
    assert.equal(ground.ref.get(hit).vitality.health.hp, 9700);
    assert.equal(air.ref.get(hit).elemental.ep.EROSION, 760);
});
