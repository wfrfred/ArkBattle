// Contract: [假想敌：胄](../../../../../../docs/content/enemies/act1autochess/simulated-armor.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { compileSpawnSchedule } from "../../../../dist/content/level/schedule.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isBlockFree, isSelfBound } from "../../../../dist/core/effects/abnormal/index.js";
import { all as projectiles, resolveTarget } from "../../../../dist/core/projectile/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { increaseHp } from "../../../../dist/core/unit/capability/vitality/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const branch = "boss_summon_enemy";
async function spawn(stage) {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const id = stage.startsWith("h07") ? "enemy_9013_acstmk" : "enemy_9013_acstmk_2";
    const entry = level.enemyDbRefs.find(row => row.id === id);
    assert.ok(entry);
    const { schedule } = compileSpawnSchedule(level, { actions: [], branches: [branch] }, createEnemyResolver(enemyDatabase), 7);
    return spawnEnemy(battle([], { schedule, rows: 7, columns: 17 }), id, "WALK", entry);
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const drone = state => all(state).find(unit => unit.definition.id === "enemy_1005_yokai");
const hit = (state, ref, power, type = "TRUE") => deal(state, createRequest({
    source: null, target: ref, attackHit: null, applyWay: "NONE",
    parameters: { type, attack: { power } },
})).state;

test("Death Swarm reuses the branch route and charges Armor only for a killed drone", async () => {
    const { state, ref } = await spawn("h07_01");
    assert.equal(drone(advanceTo(state, 64)), undefined);
    const first = advanceTo(state, 65);
    const child = drone(first);
    assert.deepEqual(child.route.main.plan.startPosition, [8, 5]);
    assert.ok(first.schedule.waiting.final.includes(child.ref));
    assert.equal(first.statistics.pending.has(child.ref), false);
    const killed = hit(first, child.ref, 100000);
    near(hp(killed, ref), 588000);
    const cooling = advanceTo(killed, 1679);
    assert.equal(drone(cooling), undefined);
    const next = advanceTo(cooling, 1680);
    const second = drone(next);
    assert.equal(next.schedule.nextPhaseIndices[branch], 0);
    assert.equal(next.lifePoints.pending.get(second.ref), 1);
    near(hp(remove(next, second.ref, { reason: "EXIT" }), ref), 588000);
});

test("Armor polls strictly below 20%, halves physical and arts and retains 1 HP", async () => {
    const { state, ref } = await spawn("h07_01_s");
    assert.ok(isSelfBound(state, ref) && isBlockFree(state, ref));
    const boundary = advanceTo(hit(state, ref, 480000), 10);
    const low = hit(boundary, ref, 2000, "PHYSICAL");
    near(hp(low, ref), 119000);
    near(hp(hit(low, ref, 1000, "ARTS"), ref), 118250);
    const protectedState = advanceTo(low, 19);
    near(hp(hit(protectedState, ref, 2000, "PHYSICAL"), ref), 118500);
    near(hp(hit(protectedState, ref, 1000, "ARTS"), ref), 118625);
    near(hp(hit(protectedState, ref, 1000), ref), 118000);
    near(hp(hit(protectedState, ref, 200000), ref), 1);
    const restored = advanceTo(increaseHp(protectedState, ref, 1000).state, 28);
    near(hp(hit(restored, ref, 1000, "ARTS"), ref), 119250);
});

function ally(state, x, attack, base = "GUARD") {
    return target(state, [x, 1], {
        side: { value: "ALLY" },
        profession: { base, extra: [], sub: null },
        offense: { attack: attribute(attack) },
        vitality: vitality(10000, { resistance: attribute(20) }),
    });
}

test("enhanced Armor spends its opening on Revive before firing a single random arts ray", async () => {
    const { state, ref } = await spawn("h08_01");
    const first = ally(state, 3, 100);
    const other = ally(first.state, 5, 500);
    const far = ally(other.state, 10, 900);
    const opening = advanceTo(far.state, 132);
    assert.ok(hasExecution(opening, ref, "3"));
    near(hp(opening, first.ref), 10000);
    const shot = advanceTo(opening, 160);
    near(hp(shot, first.ref), 9400);
    near(hp(shot, other.ref), 10000);
    near(hp(shot, far.ref), 10000);
    const swarm = advanceTo(shot, 385);
    near(hp(hit(swarm, drone(swarm).ref, 100000), ref), 1176000);
});

test("a low-HP barrage selects the strongest in-range operator at release and launches once", async () => {
    const { state, ref } = await spawn("h08_01_s");
    const initial = advanceTo(hit(state, ref, 1000000), 600);
    const early = ally(initial, 4, 200);
    const casting = advanceTo(early.state, 620);
    assert.ok(hasExecution(casting, ref, "1"));
    const late = ally(casting, 6, 300);
    const token = ally(late.state, 3, 800, "TOKEN");
    const far = ally(token.state, 11, 900);
    assert.equal([...projectiles(advanceTo(far.state, 637))].length, 0);
    const fired = advanceTo(far.state, 638);
    const shots = [...projectiles(fired)];
    assert.equal(shots.length, 1);
    assert.equal(resolveTarget(fired, shots[0]), late.ref);
    assert.equal(all(fired).filter(unit => unit.definition.id === "enemy_9016_acstmr").toArray().length, 1);
});
