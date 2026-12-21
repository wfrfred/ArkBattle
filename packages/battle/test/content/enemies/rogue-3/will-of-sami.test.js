// Contract: [“萨米的意志”](../../../../../../docs/content/enemies/rogue-3/will-of-sami.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { parseRouteDefinition } from "../../../../dist/content/level/route.js";
import { compileSpawnSchedule } from "../../../../dist/content/level/schedule.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isBlockFree, isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { all as projectiles } from "../../../../dist/core/projectile/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { disappear } from "../../../../dist/core/unit/capability/presence/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const id = "enemy_9033_acdeer";
const load = (suffix) =>
    loadLevel(
        new URL(
            `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_07${suffix}.json`,
            import.meta.url,
        ),
    );
const level = await load("");
function spawn(template = level) {
    return spawnEnemy(
        battle([], { lifePoints: { balance: 150, temporary: 0 } }),
        id,
        "WALK",
        template.enemyDbRefs.find((entry) => entry.id === id),
    );
}

const hit = (state, ref, power, type = "TRUE") =>
    deal(
        state,
        createRequest({
            source: null,
            target: ref,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type, attack: { power } },
        }),
    ).state;
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const ally = (state, position, layer = "GROUND") =>
    target(state, position, {
        side: { value: "ALLY" },
        layer: { type: layer },
        vitality: vitality(10000, { defense: attribute(100), resistance: attribute(20) }),
    });

test("h07_07 releases only current wave waits once at exactly half HP, including the 66s soldier", () => {
    const { schedule, rngState } = compileSpawnSchedule(
        level,
        {
            actions: [7, 20].map((actionIndex) => ({
                waveIndex: 0,
                fragmentIndex: 0,
                actionIndex,
            })),
            branches: [],
        },
        createEnemyResolver(enemyDatabase),
        7,
        (raw) => parseRouteDefinition(raw, raw === level.routes[8] ? "MOVE" : "EXIT"),
    );
    const state = advanceTo(battle([], { rows: 6, columns: 17, schedule, rngState }), 1981);
    const [boss, first] = state.schedule.waiting.wave;
    assert.equal(boss.get(state).definition.id, id);
    assert.deepEqual(boss.get(state).position, [8, 2]);
    assert.equal(isBlockFree(state, boss), true);
    assert.equal(unbalance.applyImpulse(state, boss, [30, 0]).value, null);

    const before = hit(state, boss, 119999);
    assert.deepEqual(before.schedule.waiting.wave, [boss, first]);
    const half = hit(before, boss, 1);
    assert.deepEqual(half.schedule.waiting, { wave: [], final: [boss, first] });
    const later = advanceTo(half, 2341);
    const [second] = later.schedule.waiting.wave;
    assert.equal(second.get(later).definition.id, "enemy_1422_lrsldr");
    assert.notEqual(second, first);
    const reduced = hit(hit(later, boss, 1500, "PHYSICAL"), boss, 1000, "ARTS");
    near(hp(reduced, boss), 120000 - 700 - 455);
    const next = hit(reduced, boss, 100);
    near(hp(next, boss), 120000 - 700 - 455 - 100);
    assert.deepEqual(next.schedule.waiting.wave, [second]);
});

test("a windup crossing half HP drops two distinct columns, hitting current occupants top to bottom after 1s", () => {
    const { state, ref } = spawn();
    const top = ally(state, [4, 2]);
    const middle = ally(top.state, [4, 1], "AIR");
    const other = ally(middle.state, [6, 2]);
    const windup = advanceTo(other.state, 20);
    const single = advanceTo(windup, 61);
    assert.equal(hp(single, top.ref), 9450);
    assert.equal(hp(single, other.ref), 10000);
    const half = hit(windup, ref, 120000);
    const released = advanceTo(half, 31);
    const bottom = ally(remove(released, ref, { reason: "DEATH", killer: null }), [4, 0]);
    const outside = ally(bottom.state, [4.36, 0]);
    const before = advanceTo(outside.state, 60);
    assert.equal(hp(before, top.ref), 10000);
    const first = advanceTo(before, 61);
    assert.equal(hp(first, top.ref), 9450);
    assert.equal(hp(first, other.ref), 9450);
    assert.equal(hp(advanceTo(first, 66), middle.ref), 10000);
    assert.equal(hp(advanceTo(first, 67), middle.ref), 9450);
    const last = advanceTo(first, 73);
    assert.equal(hp(last, bottom.ref), 9450);
    assert.equal(hp(last, outside.ref), 10000);
});

test("Lasso locks one target before Madness, hits on Begin and ticks ten more times without loop shots", () => {
    const { state, ref } = spawn();
    const first = ally(advanceTo(state, 1200), [3, 1]);
    const second = ally(hit(advanceTo(first.state, 1201), ref, 120000), [5, 1]);
    const before = advanceTo(second.state, 1230);
    assert.equal(isStunned(before, first.ref), false);
    const linked = advanceTo(before, 1231);
    assert.equal(isStunned(linked, first.ref), true);
    assert.equal(hp(linked, first.ref), 9896);
    assert.equal(isStunned(linked, second.ref), false);
    assert.equal(hp(advanceTo(linked, 1260), first.ref), 9896);
    assert.equal(hp(advanceTo(linked, 1261), first.ref), 9792);
    const last = advanceTo(linked, 1530);
    assert.equal(hp(last, first.ref), 9896 - 9 * 104);
    assert.equal(isStunned(last, first.ref), true);
    const done = advanceTo(last, 1531);
    assert.equal(hp(done, first.ref), 8856);
    assert.equal(isStunned(done, first.ref), false);
    assert.equal(hasExecution(done, ref, "Lasso"), false);
    assert.equal(hasExecution(advanceTo(done, 1532), ref, "normal-attack"), true);
});

test("double Lasso loses one link on disappearance and releases the cast on the last departure or source death", () => {
    const { state, ref } = spawn();
    const first = ally(advanceTo(hit(state, ref, 120000), 1200), [3, 1]);
    const second = ally(first.state, [5, 1], "AIR");
    const both = advanceTo(second.state, 1231);
    assert.equal(isStunned(both, first.ref), true);
    assert.equal(isStunned(both, second.ref), true);
    const one = update(both, first.ref, disappear());
    assert.equal(isStunned(one, first.ref), false);
    assert.equal(hasExecution(one, ref, "Lasso"), true);
    const ticked = advanceTo(one, 1261);
    assert.equal(hp(ticked, second.ref), 9792);
    const interrupted = hit(ticked, ref, 120000);
    assert.equal(isStunned(interrupted, second.ref), false);
    assert.equal(
        projectiles(interrupted).some(() => true),
        false,
    );
    const done = remove(ticked, second.ref, { reason: "RETREAT" });
    assert.equal(hasExecution(done, ref, "Lasso"), false);
    assert.equal(ref.get(done).action.actions.get("Lasso").cooldown.readyAtTick, done.tick + 1800);
});

test("h07_07_s Doom starts without targets at 999s, hits at 60F and charges life only on completion", async () => {
    const { state, ref } = spawn(await load("_s"));
    const waiting = advanceTo(state, 29970);
    assert.equal(hasExecution(waiting, ref, "Doom"), false);
    const cast = advanceTo(waiting, 29971);
    assert.equal(hasExecution(cast, ref, "Doom"), true);
    const ground = ally(cast, [3, 1]);
    const air = ally(ground.state, [7, 1], "AIR");
    const before = advanceTo(air.state, 30030);
    assert.equal(hp(before, ground.ref), 10000);
    const impact = advanceTo(before, 30031);
    for (const unit of [ground, air]) near(hp(impact, unit.ref), 9220);
    const tail = advanceTo(impact, 30050);
    assert.equal(tail.lifePoints.balance, 150);
    assert.equal(advanceTo(hit(tail, ref, 240000), 30051).lifePoints.balance, 150);
    const done = advanceTo(tail, 30051);
    assert.equal(done.lifePoints.balance, 120);
    assert.equal(ref.get(done), undefined);
});
