// Contract: [Diver](../../../../../../docs/content/enemies/act12side/diver.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTerrainEffect } from "../../../../dist/content/terrain/controller.js";
import { deepsea } from "../../../../dist/content/terrain/definition.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../dist/core/battle/index.js";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { create } from "../../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../../dist/core/battlefield/map/tiles.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { battleEffectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("water suppresses erosion, boosts the diver and gates concealment and its recovery", () => {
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
    const diver = spawnEnemy(initial, "enemy_1158_divman", "WALK", { destination: null });
    const wet = advanceTo(diver.state, 6);
    assert.equal(resolveAttack(wet, diver.ref.get(wet)), 336);
    const observer = target(wet, [2, 1], { side: { value: "ALLY" } });
    const visible = (s) => damage(observer.ref.get(s))(s)(diver.ref.get(s));
    const hit = advanceTo(observer.state, 30);
    assert.equal(observer.ref.get(hit).vitality.health.hp, 9664);
    assert.equal(visible(hit), false);
    const guard = target(hit, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const blocked = step(guard.state, []);
    assert.equal(visible(blocked), true);
    const released = remove(blocked, guard.ref, { reason: "RETREAT" });
    const waiting = advanceTo(released, released.tick + 90);
    assert.equal(visible(waiting), true);
    const hidden = step(waiting, []);
    assert.equal(visible(hidden), false);
    assert.equal(diver.ref.get(hidden).vitality.health.hp, 3300);
    const dry = advanceTo(update(hidden, diver.ref, setPosition([3, 1])), hidden.tick + 6);
    assert.equal(visible(dry), true);
    assert.equal(resolveAttack(dry, diver.ref.get(dry)), 240);
});
