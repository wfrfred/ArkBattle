// Contract: [Free](../../../../../../docs/content/enemies/act16d5/free.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTerrainEffect } from "../../../../dist/content/terrain/controller.js";
import { yinYang } from "../../../../dist/content/terrain/definition.js";
import { switchPolarity, yin, yang } from "../../../../dist/content/terrain/yin-yang.js";
import { create as createMap } from "../../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../../dist/core/battlefield/map/tiles.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { forHost, install } from "../../../../dist/core/effect/index.js";
import { hasEffectiveEffect } from "../../../../dist/core/effects/abnormal/rules.js";
import { isBarrier, isInvincible } from "../../../../dist/core/effects/protection/index.js";
import { all as projectiles } from "../../../../dist/core/projectile/index.js";
import { battle } from "../../../helpers/battle.js";
import { battleEffectInitial, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

function yangField() {
    const terrain = yinYang.create({ yang: true, same: 0.6, different: 1.4 });
    const initial = {
        elevation: "LOWLAND", placement: "ALL", passability: "ALL",
        walkCost: 1, allowsBlocking: true, siteCondition: null, collision: null,
    };
    const tiles = Array.from({ length: 60 }, () => createTile({ terrain, initial }))
        .reduce((entries, tile) => entries.add(tile), Tiles.empty());
    return battle([], {
        map: createMap(6, 10, tiles, [], []),
        initialEffects: [{ definition: createTerrainEffect(yinYang, null), ...battleEffectInitial }],
    });
}

const spawn = (level = 0, state = battle()) =>
    spawnEnemy(state, "enemy_1517_xi", "WALK", { level, destination: null });
const ally = { side: { value: "ALLY" } };
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const shields = (state, free) => forHost(state, free.ref).filter(isBarrier).map(e => e.state.amount).toArray();
const hit = (state, free, type, power) => deal(state, createRequest({
    source: null, target: free.ref, attackHit: null, applyWay: "NONE",
    parameters: { type, attack: { power } },
})).state;

test("Free keeps yang through the wait, then changes to yin and fires twice at the same target", () => {
    const free = spawn();
    const guard = target(free.state, [2, 1], ally);
    const marked = advanceTo(install(guard.state, guard.ref, yang, effectInitial).state, 120);
    assert.equal(hp(marked, guard), 10000);
    const first = advanceTo(marked, 150);
    assert.equal(hp(first, guard), 9700);
    const down = hit(first, free, "TRUE", 30000);
    const waiting = advanceTo(down, 226);
    assert.equal(hp(waiting, free), 1);
    assert.ok(hasEffectiveEffect(waiting, free.ref, yang));
    near(hp(advanceTo(waiting, 251), free), 10000);
    const volley = advanceTo(waiting, 436);
    assert.deepEqual(projectiles(volley).map(p => p.definition.id).toArray(),
        ["projectile_enemy_xi", "projectile_enemy_xi"]);
    const back = advanceTo(volley, 450);
    assert.equal(hp(back, free), 30000);
    assert.ok(hasEffectiveEffect(back, free.ref, yin));
    assert.ok(!hasEffectiveEffect(back, free.ref, yang));
    assert.equal(hp(back, guard), 9700 - 2 * 735);
    assert.ok(isInvincible(back, free.ref));
    const end = advanceTo(back, 601);
    assert.equal(free.ref.get(hit(end, free, "TRUE", 30000)), undefined);
});

test("Cross Attack hits before flipping the nearest ground target's nine tiles including empty arms", () => {
    const free = spawn(1, yangField());
    const diagonal = target(free.state, [6, 4], ally);
    const center = target(diagonal.state, [5, 3], ally);
    const arm = target(center.state, [7, 3], ally);
    const air = target(arm.state, [5, 1], { ...ally, layer: { type: "AIR" } });
    const beyond = target(air.state, [8, 3], ally);
    const released = advanceTo(beyond.state, 466);
    assert.deepEqual(projectiles(released).map(p => p.definition.id).toArray(), ["projectile_enemy_xi_s"]);
    assert.equal(hp(released, center), 10000);
    const blast = advanceTo(released, 467);
    assert.deepEqual([center, arm, air, diagonal, beyond].map(unit => hp(blast, unit)),
        [9640, 9640, 9400, 10000, 10000]);
    assert.ok(hasEffectiveEffect(blast, center.ref, yin));
    assert.ok(hasEffectiveEffect(blast, arm.ref, yin));
    assert.ok(hasEffectiveEffect(blast, diagonal.ref, yang));
    assert.ok(hasEffectiveEffect(blast, beyond.ref, yang));
    for (const position of [[3, 3], [4, 3], [6, 3], [5, 1], [5, 2], [5, 4], [5, 5]]) {
        const late = target(blast, position, ally);
        assert.ok(hasEffectiveEffect(advanceTo(late.state, 469), late.ref, yin));
    }
});

test("rebirth restarts Cross Attack's initial delay and adds a separate farthest cross", () => {
    const free = spawn(0, yangField());
    const down = hit(switchPolarity(free.state, free.ref), free, "TRUE", 30000);
    const middle = target(down, [6, 4], ally);
    const far = target(middle.state, [8, 1], ally);
    const close = target(far.state, [4, 1], ally);
    const both = target(close.state, [6, 1], ally);
    const before = advanceTo(both.state, 600);
    assert.equal(hp(before, close), 10000);
    const blast = advanceTo(before, 620);
    assert.deepEqual([close, middle, far, both].map(unit => hp(blast, unit)),
        [9685, 10000, 9685, 8950]);
    assert.ok(hasEffectiveEffect(blast, both.ref, yang));
});

test("true and elemental bypass the layers, only depletion of the last interrupts Shield Burst", () => {
    const free = spawn();
    const guard = target(free.state, [4, 1], ally);
    const cast = advanceTo(guard.state, 901);
    const pierced = hit(hit(cast, free, "TRUE", 100), free, "ELEMENTAL", 100);
    assert.equal(hp(pierced, free), 29800);
    assert.deepEqual(shields(pierced, free), [2500, 2500, 2500]);
    const holding = hit(pierced, free, "ARTS", 14998);
    assert.deepEqual(shields(holding, free), [1]);
    assert.equal(hp(advanceTo(holding, 1351), guard), 6500);
    const broken = hit(holding, free, "PHYSICAL", 751);
    assert.equal(hp(advanceTo(broken, 1351), guard), 9500);
});

test("level one reborn Shield Burst uses its own delay, capacity and late area selection", () => {
    const free = spawn(1);
    const down = hit(free.state, free, "TRUE", 40000);
    const guard = target(down, [4, 1], ally);
    const before = advanceTo(guard.state, 1950);
    assert.deepEqual(shields(before, free), []);
    const cast = advanceTo(before, 1951);
    assert.deepEqual(shields(cast, free), [4000, 4000, 4000]);
    const late = target(cast, [2, 1], ally);
    const end = advanceTo(late.state, 2251);
    assert.equal(hp(end, late), 4960);
    assert.equal(hp(end, guard), hp(cast, guard) - 5040);
    assert.deepEqual(shields(end, free), []);
});
