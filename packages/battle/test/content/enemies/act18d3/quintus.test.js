// Contract: [盐风主教昆图斯](../../../../../../docs/content/enemies/act18d3/quintus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionStarted, attackStarted } from "../../../../dist/content/common/actions/event.js";
import { targetable } from "../../../../dist/content/common/capabilities.js";
import { phase } from "../../../../dist/content/enemies/act18d3/quintus/growth.js";
import { isContentEvent } from "../../../../dist/core/battle/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../dist/core/battle/targeting/index.js";
import { isBlockFree } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { setRestriction } from "../../../../dist/core/unit/capability/vitality/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const level = await loadLevel(new URL(
    "../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_04.json",
    import.meta.url,
));
const id = "enemy_1521_dslily";
const reference = level.enemyDbRefs.find(entry => entry.id === id);
const spawn = (initial = battle()) => spawnEnemy(initial, id, "WALK", reference);
const hit = (state, ref, power) => deal(state, createRequest({
    source: null, target: ref, attackHit: null, applyWay: "NONE",
    parameters: { type: "TRUE", attack: { power } },
})).state;
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const neural = (state, unit) => unit.ref.get(state).elemental.ep.NEURAL;
const started = (state, event) => state.events.find(item => isContentEvent(item, event))?.payload.actionId;

function ally(state, defense = 0, taunt = 0, layer = "GROUND") {
    return target(state, [7, 1], {
        side: { value: "ALLY" }, layer: { type: layer },
        targetable: targetable("DEFAULT", "ROUTE_DISTANCE", taunt),
        vitality: vitality(10000, { defense: attribute(defense), resistance: attribute(20) }),
        elemental: elemental(allyBursts),
    });
}

test("Quintus stays at spawn, rejects force and blocking, and can be hit above the root", () => {
    const { state, ref } = spawn();
    const later = advanceTo(state, 90);
    const boss = ref.get(later);
    assert.deepEqual(boss.position, [1, 1]);
    assert.equal(isBlockFree(later, ref), true);
    assert.equal(unbalance.applyImpulse(later, ref, [30, 0]).value, null);
    const point = [{ type: "CIRCLE", offset: [0, 0], radius: 0 }];
    assert.equal(inRange([3.47, 3.47], point)(boss), true);
    assert.equal(inRange([3.48, 3.47], point)(boss), false);
    assert.equal(inRange([1, 0.52], point)(boss), false);
});

test("each surviving loss can advance only one stage, strictly past 33% and 66% lost", () => {
    const { state, ref } = spawn();
    const first = hit(state, ref, 33000);
    assert.equal(phase(first, ref), "Default");
    const grown = hit(first, ref, 1);
    assert.equal(resolveAttack(grown, ref.get(grown)), 672);
    const second = hit(grown, ref, 32999);
    assert.equal(phase(second, ref), "G1");
    const final = hit(second, ref, 1);
    assert.equal(resolveAttack(final, ref.get(final)), 816);
});

test("the 75s timer and a loss on its deadline share one transition, then G1 gets 200s", () => {
    const { state, ref } = spawn();
    const before = advanceTo(state, 2250);
    assert.equal(phase(before, ref), "Default");
    assert.equal(phase(advanceTo(before, 2251), ref), "G1");
    assert.equal(phase(advanceTo(hit(before, ref, 70000), 2251), ref), "G1");
    const early = hit(advanceTo(state, 30), ref, 40000);
    const waiting = advanceTo(early, 6030);
    assert.equal(phase(waiting, ref), "G1");
    assert.equal(phase(advanceTo(waiting, 6031), ref), "G2");
});

test("growth interrupts a windup but keeps released marks, which read the new ATK", () => {
    const { state, ref } = spawn();
    const middle = ally(state, 100);
    const high = ally(middle.state, 200, 0, "AIR");
    const bait = ally(high.state, 0, 1);
    const interrupted = hit(advanceTo(bait.state, 10), ref, 40000);
    const retry = advanceTo(interrupted, 106);
    assert.equal(hp(retry, high), 10000);
    assert.equal(started(retry, attackStarted), "normal-attack");

    const released = advanceTo(bait.state, 12);
    const before = advanceTo(hit(released, ref, 40000), 23);
    assert.equal(hp(before, high), 10000);
    const impact = advanceTo(before, 24);
    assert.equal(hp(impact, middle), 10000);
    assert.equal(hp(impact, high), 9528);
    assert.equal(hp(impact, bait), 9328);
    near(neural(impact, high), 1000 - 672 * 0.2);
});

test("G1 Rockfall ignores taunt, then Tidewater applies separate arts and neural ratios", () => {
    const { state, ref } = spawn();
    const ready = advanceTo(hit(state, ref, 40000), 120);
    const bait = ally(ready, 0, 1);
    const guards = [ally(bait.state, 10)];
    for (const defense of [20, 30, 40]) guards.push(ally(guards.at(-1).state, defense));
    const before = advanceTo(guards.at(-1).state, 178);
    assert.equal(hp(before, guards[0]), 10000);
    const impact = advanceTo(before, 179);
    assert.equal(hp(impact, bait), 10000);
    for (const [i, guard] of guards.entries()) {
        near(hp(impact, guard), 10000 - 672 * 1.4 + 10 * (i + 1));
        assert.equal(neural(impact, guard), 1000);
    }

    const beforeTide = advanceTo(impact, 480);
    const tide = advanceTo(beforeTide, 481);
    near(hp(beforeTide, bait) - hp(tide, bait), 672 * 0.5 * 0.8);
    near(neural(beforeTide, bait) - neural(tide, bait), 672 * 0.667);
});

test("G2 Tidewater deals melee damage to the initial targets and repeats 3.5s after the animation ends", () => {
    const { state, ref } = spawn();
    const grown = hit(hit(state, ref, 40000), ref, 30000);
    const ready = advanceTo(grown, 30);
    const ground = ally(ready, 500);
    const air = ally(ground.state, 0, 0, "AIR");
    const third = ally(air.state);
    const protectedAir = update(third.state, air.ref, setRestriction({
        id: "test/melee-only", group: null,
        value: { allows: (_state, { request }) => request.applyWay === "MELEE" },
    }));
    const late = ally(advanceTo(protectedAir, 40));
    const impact = advanceTo(late.state, 41);
    for (const unit of [ground, air, third]) near(hp(impact, unit), 10000 - 816 * 0.2 * 0.8);
    near(neural(impact, ground), 1000 - 816 * 0.2);
    assert.equal(hp(impact, late), 10000);
    assert.equal(started(advanceTo(impact, 186), attackStarted), "TidewaterG2");
});

test("the Stronghold Doom override waits 999s in G2, then charges 100 life points four seconds into the cast", () => {
    const { state, ref } = spawn(battle([], { lifePoints: { balance: 150, temporary: 0 } }));
    const grown = hit(hit(advanceTo(state, 30), ref, 40000), ref, 30000);
    const cast = advanceTo(grown, 30001);
    assert.equal(started(cast, actionStarted), "Doom");
    const before = advanceTo(cast, 30120);
    assert.equal(before.lifePoints.balance, 150);
    assert.equal(advanceTo(hit(before, ref, 30000), 30121).lifePoints.balance, 150);
    assert.equal(advanceTo(before, 30135).lifePoints.balance, 50);
});
