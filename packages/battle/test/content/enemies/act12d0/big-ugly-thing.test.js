// Contract: [“巨大的丑东西”](../../../../../../docs/content/enemies/act12d0/big-ugly-thing.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { trees } from "../../../../dist/content/devices/wooden-wall.js";
import { parseBattlefieldMap } from "../../../../dist/content/level/map.js";
import { parsePredefined } from "../../../../dist/content/level/predefined.js";
import { at } from "../../../../dist/core/battlefield/occupancy.js";
import { removed } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { tables } from "../../../helpers/tables.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveDefense, resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const spawn = (level = 0) => spawnEnemy(battle(), "enemy_1512_mcmstr", "WALK", { destination: null, level });
const ally = { side: { value: "ALLY" } };
const guard = { ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] } };
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const lethal = (state, enemy) => deal(state, createRequest({
    source: null, target: enemy.ref, attackHit: null, applyWay: "NONE",
    parameters: { type: "TRUE", attack: { power: 100000 } },
})).state;

test("The machine shoots a ground target and splashes nearby airborne units on arrival", () => {
    const enemy = spawn();
    const primary = target(enemy.state, [3, 1], ally);
    const air = { ...ally, layer: { type: "AIR" } };
    const near = target(primary.state, [4.4, 2.4], air);
    const far = target(near.state, [1, 1], air);
    const flying = advanceTo(far.state, 29);
    assert.equal(hp(flying, primary), 10000);
    const end = advanceTo(flying, 30);
    assert.deepEqual([primary, near, far].map(unit => hp(end, unit)), [9500, 9500, 10000]);
});

test("The blocked machine deals only the rage strike to its blocker at level 1", () => {
    const enemy = spawn(1);
    const front = target(enemy.state, [1, 1], guard);
    const other = target(front.state, [1.5, 1], ally);
    const end = advanceTo(acquire(other.state, front.ref, enemy.ref), 18);
    assert.deepEqual([front, other].map(unit => hp(end, unit)), [7550, 10000]);
});

test("Reborning blasts ground units present at detonation during the ten-second wait", () => {
    const enemy = spawn();
    const first = target(enemy.state, [2, 1], ally);
    const waiting = lethal(first.state, enemy);
    const late = target(advanceTo(waiting, 60), [3.8, 1], ally);
    const outside = target(late.state, [4.5, 1], ally);
    assert.equal(hp(advanceTo(outside.state, 65), first), 10000);
    const burst = advanceTo(outside.state, 67);
    assert.deepEqual([first, late, outside].map(unit => hp(burst, unit)), [9250, 9250, 10000]);
    assert.ok(isStunned(burst, late.ref));
    assert.equal(hp(advanceTo(burst, 226), enemy), 20000);
    assert.equal(isStunned(advanceTo(burst, 547), late.ref), false);
});

test("The pilot returns at full HP, cannot fight or be blocked and loses HP every second", () => {
    const enemy = spawn();
    const returned = advanceTo(lethal(enemy.state, enemy), 301);
    const bird = enemy.ref.get(returned);
    assert.equal(hp(returned, enemy), 40000);
    assert.equal(resolveDefense(returned, bird), 1200);
    assert.equal(resolveResistance(returned, bird), 50);
    near(resolve(bird.definition.locomotion.speed, bird.locomotion.speed, returned, bird) * 30, 1.3);
    const front = target(returned, [1, 1], guard);
    const end = advanceTo(acquire(front.state, front.ref, enemy.ref), 361);
    assert.equal(enemy.ref.get(end).blockable.relation, null);
    assert.equal(hp(end, front), 10000);
    assert.equal(hp(end, enemy), 37400);
    assert.equal(enemy.ref.get(advanceTo(lethal(end, enemy), 362)), undefined);
});

test("A ready CutTree without a wooden wall leaves the machine free to shoot", () => {
    const enemy = spawn();
    const ordinary = target(advanceTo(enemy.state, 900), [2, 1], ally);
    assert.equal(hp(advanceTo(ordinary.state, 926), ordinary), 9500);
});

test("CutTree replaces a real adjacent tree with a stump and ends its defense aura", async () => {
    const level = await loadLevel(new URL(
        "../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act12d0/level_act12d0_08.json",
        import.meta.url,
    ));
    const map = parseBattlefieldMap(level.mapData, { mire: null, deepsea: null, tileDeploymentPrefabs: [] });
    let killer;
    const plants = level.predefines.tokenInsts.filter(item => item.inst.characterKey === "trap_015_tree")
        .map(item => {
            const tree = parsePredefined(item, tables).unit;
            return { ...tree, hooks: tree.hooks.set(removed, {
                id: "test/felling", priority: 0,
                invoke(state, departure) {
                    killer = departure.killer;
                    return { state, value: undefined };
                },
            }) };
        });
    const enemy = spawnEnemy(battle(plants, { map }), "enemy_1512_mcmstr", "WALK", { destination: null });
    const guard = target(advanceTo(enemy.state, 940), [3, 2], ally);
    const windup = advanceTo(guard.state, 947);
    assert.equal(resolveDefense(windup, guard.ref.get(windup)), 150);
    const cut = advanceTo(windup, 948);
    assert.equal(killer, enemy.ref);
    assert.equal(trees(cut).length, plants.length - 1);
    assert.equal(at(cut.battlefield, [2, 2]).occupant.get(cut).definition.id, "trap_017_wooden_broke");
    assert.equal(resolveDefense(cut, guard.ref.get(cut)), 0);
});
