// Contract: [阿利斯泰尔，帝国余晖](../../../../../../docs/content/enemies/act37side/alistair.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { normal as normalSite } from "../../../../dist/content/terrain/condition.js";
import { at } from "../../../../dist/core/battlefield/occupancy.js";
import { forHost } from "../../../../dist/core/effect/index.js";
import { isBlockFree } from "../../../../dist/core/effects/abnormal/index.js";
import {
    resolveDefense,
    resolveResistance,
} from "../../../../dist/core/unit/capability/vitality/index.js";
import { all, remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

const id = "enemy_9032_aclionk";
const blade = "enemy_10028_vtswd";
const vest = "enemy_10029_vtshld";
const wand = "enemy_10030_vtwand";
const ally = { side: { value: "ALLY" } };

async function reference(suffix) {
    const level = await loadLevel(
        new URL(
            `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_06${suffix}.json`,
            import.meta.url,
        ),
    );
    return level.enemyDbRefs.find((entry) => entry.id === id);
}

const normal = await reference("");
const special = await reference("_s");
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const hit = (state, boss, power, source = null) =>
    damage(state, {
        source,
        target: boss.ref,
        attackHit: null,
        parameters: parameters(power, source ? "PHYSICAL" : "TRUE"),
    }).state;

function drop(state, key, position) {
    const item = spawnEnemy(state, key, "FLY", { destination: null });
    return { ref: item.ref, state: update(item.state, item.ref, setPosition(position)) };
}

test("h07_06 spends ten SP after switching modes and drops on the cross only once", () => {
    const boss = spawnEnemy(battle([], { siteCondition: normalSite }), id, "WALK", normal);
    assert.equal(hp(boss.state, boss), 150000);
    assert.ok(isBlockFree(boss.state, boss.ref));
    const ready = advanceTo(hit(advanceTo(boss.state, 270), boss, 75000), 299);
    const guard = target(
        ready,
        [2, 1],
        {
            ...ally,
            profession: { base: "GUARD", sub: "LORD", extra: [] },
            occupancy: { slot: "OCCUPANT" },
        },
        { occupancy: { tile: [2, 1], direction: "RIGHT" } },
    );
    const other = target(
        guard.state,
        [3, 1],
        {
            ...ally,
            profession: { base: "SNIPER", sub: null, extra: [] },
            occupancy: { slot: "OCCUPANT" },
        },
        { occupancy: { tile: [3, 1], direction: "RIGHT" } },
    );
    const equipped = drop(other.state, blade, [3, 1]);
    const diagonal = target(equipped.state, [3, 2], ally);
    const before = advanceTo(diagonal.state, 326);
    assert.equal(hp(before, guard), 10000);
    assert.equal(boss.ref.get(before).skill.sp.value, 0);
    const impact = advanceTo(before, 327);
    assert.equal(hp(impact, guard), 8360);
    assert.equal(hp(impact, other), 8360);
    assert.equal(hp(impact, diagonal), 10000);
    assert.ok(
        forHost(impact, guard.ref).some(
            (e) => e.definition.group?.id === "londinium-equipment/operator",
        ),
    );
    const after = advanceTo(impact, 369);
    assert.equal(hp(after, guard), 8360);
    const drops = all(after)
        .filter((u) => [blade, vest, wand].includes(u.definition.id))
        .map((u) => u.position)
        .toArray();
    assert.deepEqual([...drops].sort(), [
        [2, 0],
        [2, 2],
    ]);
    const absent = remove(before, guard.ref, { reason: "RETREAT" });
    const fallback = advanceTo(absent, 327);
    assert.equal(hp(fallback, other), 8360);
    assert.ok(
        all(fallback).some(
            (unit) =>
                [blade, vest, wand].includes(unit.definition.id) &&
                unit.position[0] === 2 &&
                unit.position[1] === 1,
        ),
    );
});

test("h07_06_s interrupts a normal attack at half HP and activates only the newest two items", () => {
    const boss = spawnEnemy(battle(), id, "WALK", special);
    assert.equal(hp(boss.state, boss), 15000);
    const victim = target(boss.state, [3, 1], ally);
    const attacking = advanceTo(victim.state, 10);
    assert.equal(hp(advanceTo(attacking, 46), victim), 9180);
    const old = drop(attacking, vest, [5, 1]);
    const sword = drop(old.state, blade, [7, 1]);
    const staff = drop(sword.state, wand, [4, 1]);
    const before = advanceTo(hit(staff.state, boss, 7500), 59);
    const owner = boss.ref.get(before);
    assert.equal(resolveDefense(before, owner), 2060);
    assert.equal(resolveResistance(before, owner), 65);
    assert.ok(staff.ref.get(before));
    const active = advanceTo(before, 60);
    assert.ok(old.ref.get(active));
    assert.equal(sword.ref.get(active), undefined);
    assert.equal(staff.ref.get(active), undefined);
    const echo = at(active.battlefield, [4, 1]).occupant;
    assert.equal(echo.get(active).definition.id, "trap_185_vtlntw");
    assert.equal(hp(advanceTo(active, 79), victim), 10000);
    assert.equal(hp(advanceTo(active, 81), victim), 9800);
    assert.equal(hp(advanceTo(active, 110), victim), 9375);
});

test("a blade waits without a target while successive vests replace and reverse the shield", () => {
    const boss = spawnEnemy(battle(), id, "WALK", normal);
    const vest1 = drop(boss.state, vest, [3, 1]);
    const sword = drop(vest1.state, blade, [4, 1]);
    const active = advanceTo(sword.state, 50);
    assert.ok(sword.ref.get(active));
    assert.equal(vest1.ref.get(active), undefined);
    const right = target(active, [6, 1], ally);
    const first = hit(right.state, boss, 6030, right.ref);
    near(hp(hit(first, boss, 4100), boss), 149900);
    const vest2 = drop(first, vest, [3, 1]);
    const next = advanceTo(vest2.state, 150);
    near(hp(hit(next, boss, 6130, right.ref), boss), 149900);
});

test("Suicide hits globally at frame 129 and deducts life only on cast completion", () => {
    const boss = spawnEnemy(
        battle([], { lifePoints: { balance: 101, temporary: 0 } }),
        id,
        "WALK",
        normal,
    );
    const ready = advanceTo(boss.state, 999 * 30);
    const far = target(ready, [7, 1], ally);
    const before = advanceTo(far.state, ready.tick + 129);
    assert.equal(hp(before, far), 10000);
    const impact = advanceTo(before, ready.tick + 130);
    assert.equal(hp(impact, far), 9180);
    assert.equal(impact.lifePoints.balance, 101);
    const done = advanceTo(impact, ready.tick + 171);
    assert.equal(done.lifePoints.balance, 1);
    assert.equal(boss.ref.get(done), undefined);
});
