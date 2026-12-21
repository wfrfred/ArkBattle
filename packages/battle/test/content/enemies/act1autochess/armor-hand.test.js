// Contract: [斩胄之剑、破胄之锤](../../../../../../docs/content/enemies/act1autochess/armor-hand.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { handPhase } from "../../../../dist/content/enemies/act1autochess/armor-hand/unit.js";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { compileSpawnSchedule } from "../../../../dist/content/level/schedule.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isBlockFree, isSelfBound, isStunned } from "../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../dist/core/effects/protection/index.js";
import { resolveType } from "../../../../dist/core/unit/capability/layer/index.js";
import { all } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

const sword = "enemy_9014_acstma";
const hammer = "enemy_9015_acstmb";
const hands = (state, id) => all(state).filter(unit => unit.definition.id === id).toArray();
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const ally = (state, position, attack, extra = {}) => target(state, position, {
    side: { value: "ALLY" }, profession: { base: "GUARD", sub: "LORD", extra: [] },
    offense: { attack: attribute(attack) }, ...extra,
});
const hit = (state, ref, power = 100, attackHit = null) => deal(state, createRequest({
    source: null, target: ref, attackHit, applyWay: "NONE",
    parameters: { type: "TRUE", attack: { power } },
})).state;

async function spawn(id, suffix = "") {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h08_01${suffix}.json`,
        import.meta.url,
    ));
    const actionIndex = level.waves[0].fragments[0].actions.findIndex(action => action.key === id);
    const { schedule, rngState } = compileSpawnSchedule(level, {
        actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex }],
        branches: ["left_hand_blink", "right_hand_blink", "left_hand_origin", "right_hand_origin"],
    }, createEnemyResolver(enemyDatabase), 7);
    const state = advanceTo(battle([], { rows: 6, columns: 17, schedule, rngState }), 1);
    const [hand] = hands(state, id);
    return { state, ref: hand.ref };
}

test("initial guard and global swing trigger allow a late ground target but exclude air", async () => {
    const hand = await spawn(sword);
    const air = ally(hand.state, [10, 3], 200, { layer: { type: "AIR" } });
    assert.ok(isSelfBound(air.state, hand.ref));
    assert.ok(isBlockFree(air.state, hand.ref));
    near(hp(hit(air.state, hand.ref), hand.ref), 240000);
    const late = ally(advanceTo(air.state, 150), [11, 3], 100);
    const state = advanceUntil(late.state, s => hp(s, late.ref) < 10000, 110);
    near(hp(state, late.ref), 9700);
    near(hp(state, air.ref), 10000);
    assert.equal(state.tick - 1 - hand.ref.get(state).action.actions.get("normal-attack").execution.startedAtTick, Math.ceil(24 * 180 / 43));
});

test("launch loses protection at the blink, hits the lowest ATK tile and returns with absolute HP", async () => {
    const hand = await spawn(sword, "_s");
    const low = ally(hand.state, [12, 4], 100, { vitality: vitality(10000, { defense: attribute(50) }) });
    const corner = ally(low.state, [11, 3], 400);
    const far = ally(corner.state, [14, 4], 300);
    const start = advanceUntil(advanceTo(far.state, 750), s => hand.ref.get(s).action.actions.get("Launch").execution, 180);
    const launch = hand.ref.get(start).action.actions.get("Launch").execution;
    assert.ok(launch);
    const before = advanceTo(start, launch.startedAtTick + 41);
    assert.equal(handPhase(hand.ref.get(before)), "DOCKED");
    const blink = advanceTo(before, before.tick + 1);
    assert.deepEqual(hand.ref.get(blink).position, [14, 4]);
    assert.equal(handPhase(hand.ref.get(blink)), "LAUNCHED");
    assert.equal(isInvincible(blink, hand.ref), false);
    const moving = advanceUntil(hit(blink, hand.ref), s => hand.ref.get(s).position[0] < 14, 30);
    assert.equal(moving.tick - 1 - launch.startedAtTick, 63);
    const arrival = advanceUntil(moving, s => !hand.ref.get(s), 150);
    const [returned] = hands(arrival, sword);
    assert.equal(handPhase(returned), "RETURNED");
    assert.deepEqual(returned.position, [10, 2]);
    assert.ok(isInvincible(arrival, returned.ref));
    assert.deepEqual(arrival.schedule.waiting.final, [returned.ref]);
    near(hp(arrival, returned.ref), 239900);
    assert.ok(isStunned(arrival, low.ref) && isStunned(arrival, corner.ref));
    assert.equal(isStunned(arrival, far.ref), false);
    near(hp(arrival, low.ref), 9850);
    const end = advanceTo(arrival, arrival.tick + 301);
    assert.equal(isStunned(end, low.ref), false);
    near(hp(end, low.ref), 8500);
});

test("a target on the blink tile still gives the full Launch_End window", async () => {
    const hand = await spawn(sword);
    const defender = ally(advanceTo(hand.state, 750), [14, 4], 100);
    const window = advanceTo(defender.state, 750 + 63);
    assert.equal(handPhase(hand.ref.get(window)), "LAUNCHED");
    assert.equal(isStunned(window, defender.ref), false);
    const impact = advanceTo(window, window.tick + 1);
    assert.equal(hand.ref.get(impact), undefined);
    assert.ok(isStunned(impact, defender.ref));
});

test("hammer transfers before amplification, drops on applied hit 15 and returns when the inner stun ends", async () => {
    const hand = await spawn(hammer);
    const tank = ally(hand.state, [7, 2], 300, { vitality: vitality(50000) });
    const first = advanceUntil(tank.state, s => hp(s, tank.ref) < 50000, 180);
    near(hp(first, tank.ref), 50000 - 525);
    assert.equal(first.tick - 1 - hand.ref.get(first).action.actions.get("normal-attack").execution.startedAtTick, 26);
    const other = target(first, [8, 0], { id: "enemy_9013_acstmk", rank: { value: "BOSS" } });
    const boss = target(other.state, [9, 0], { id: "enemy_9013_acstmk_2", rank: { value: "BOSS" }, vitality: vitality(600000) });
    const flight = advanceUntil(advanceTo(boss.state, 1650), s => !isInvincible(s, hand.ref), 95);
    assert.deepEqual(hand.ref.get(flight).position, [2, 4]);
    let state = hit(flight, hand.ref, 100, "HIT_FAILED");
    for (let i = 0; i < 14; i++) state = hit(state, hand.ref);
    assert.equal(resolveType(hand.ref.get(state)), "AIR");
    state = hit(state, hand.ref);
    assert.equal(resolveType(hand.ref.get(state)), "GROUND");
    assert.equal(handPhase(hand.ref.get(state)), "LAUNCHED");
    state = hit(state, hand.ref);
    near(hp(state, hand.ref), 250000 - 1500 - 130);
    near(hp(state, boss.ref), 600000 - 1600);
    near(hp(state, other.ref), 10000);
    const back = advanceUntil(state, s => !hand.ref.get(s), 301);
    assert.equal(back.tick - state.tick, 300);
    const [returned] = hands(back, hammer);
    assert.deepEqual(returned.position, [6, 2]);
    near(hp(back, returned.ref), 248370);
    assert.equal(resolveType(returned), "AIR");
    const dead = hit(state, hand.ref, 300000);
    assert.equal(hands(dead, hammer).length, 0);
    near(hp(dead, boss.ref), 600000 - 1600 - 300000);
});
