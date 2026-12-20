// Contract: [Gravekeeper Gargoyle](../../../../../../docs/content/enemies/main-09/gravekeeper-gargoyle.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { isBlockFree, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveType } from "../../../../dist/core/unit/capability/layer/index.js";
import {
    resolveDefense,
    resolveResistance,
} from "../../../../dist/core/unit/capability/vitality/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { effectInitial } from "../../../helpers/effect.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

function strike(state, ref, power) {
    return damage(state, {
        source: null,
        target: ref,
        attackHit: null,
        parameters: parameters(power, "TRUE"),
    });
}

test("A grounded gargoyle keeps silenceable Refraction while its stone shell can be destroyed", () => {
    const enemy = spawnEnemy(battle(), "enemy_1172_dugago_2", "WALK");
    const stone = strike(enemy.state, enemy.ref, 15000).state;
    assert.equal(enemy.ref.get(stone).vitality.health.hp, 2400);
    assert.equal(resolveDefense(stone, enemy.ref.get(stone)), 1550);
    assert.equal(resolveResistance(stone, enemy.ref.get(stone)), 100);
    assert.ok(isBlockFree(stone, enemy.ref));
    const silenced = install(stone, enemy.ref, silence, effectInitial).state;
    assert.equal(resolveResistance(silenced, enemy.ref.get(silenced)), 30);
    assert.equal(strike(silenced, enemy.ref, 2400).value.killed, true);
});

test("A surviving statue takes flight with its remaining HP and begins ranged Arts attacks", () => {
    const enemy = spawnEnemy(battle(), "enemy_1172_dugago", "WALK");
    const ally = target(enemy.state, [2, 1], {
        side: { value: "ALLY" },
        vitality: vitality(10000, { defense: attribute(1000) }),
    });
    const down = strike(ally.state, enemy.ref, 15000).state;
    const chipped = strike(down, enemy.ref, 500).state;
    const statue = advanceTo(chipped, 300);
    assert.deepEqual(enemy.ref.get(statue).position, [1, 1]);
    assert.equal(resolveType(enemy.ref.get(statue)), "GROUND");
    assert.equal(ally.ref.get(statue).vitality.health.hp, 10000);
    const flying = advanceTo(statue, 350);
    assert.equal(resolveType(enemy.ref.get(flying)), "AIR");
    assert.equal(enemy.ref.get(flying).locomotion.mode, "FLY");
    assert.equal(enemy.ref.get(flying).vitality.health.hp, 1500);
    assert.equal(resolveDefense(flying, enemy.ref.get(flying)), 550);
    assert.equal(ally.ref.get(flying).vitality.health.hp, 9450);
});
