// Contract: [Rat King](../../../../../../docs/content/enemies/act5d0/rat-king.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../dist/core/unit/capability/vitality/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const spawn = (level = 0) =>
    spawnEnemy(battle(), "enemy_1509_mousek", "WALK", { level, destination: null });
const ally = { side: { value: "ALLY" } };
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;

test("only Arts spends the three Rat King layers and the last point maintains defense", () => {
    const king = spawn();
    const hit = (state, type, power) => deal(state, createRequest({
        source: null, target: king.ref, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } },
    })).state;
    const pierced = hit(king.state, "PHYSICAL", 4000);
    assert.equal(hp(pierced, king), 21350);
    const holding = hit(pierced, "ARTS", 20000);
    assert.deepEqual(holding.events.filter(e => e.type === "BARRIER_ABSORBED").map(e => e.amount),
        [4667, 4667, 4666]);
    assert.equal(resolveDefense(holding, king.ref.get(holding)), 3350);
    const broken = hit(holding, "ARTS", 100);
    assert.equal(resolveDefense(broken, king.ref.get(broken)), 350);
    assert.equal(hp(broken, king), 21281);
});

test("the Rat King's bolt gains damage at half HP and loses it after healing", () => {
    const king = spawn();
    const guard = target(king.state, [2, 1], ally);
    const adjust = (state, delta) =>
        applyAdjustment(state, { source: null, killer: null, target: king.ref, delta }).state;
    const low = advanceTo(adjust(guard.state, -11000), 80);
    assert.equal(hp(low, guard), 9295);
    assert.equal(hp(advanceTo(adjust(low, 1), 180), guard), 8825);
});

test("Drift Sand picks a later maximum and hits each arm and the center once", () => {
    const king = spawn(1);
    const first = target(king.state, [4, 0], ally);
    const center = target(advanceTo(first.state, 200), [6, 1], { ...ally, vitality: vitality(12000) });
    const arm = target(center.state, [4, 1], ally);
    const air = target(arm.state, [6, 2], { ...ally, layer: { type: "AIR" }, vitality: vitality(15000) });
    const blast = advanceTo(air.state, 380);
    assert.deepEqual([first, center, arm, air].map(unit => hp(blast, unit)), [10000, 10500, 8500, 13500]);
});

test("Sand Storm picks a new minimum and late arrivals keep their own first debuff deadline", () => {
    const king = spawn(1);
    const first = target(king.state, [7, 2], ally);
    const center = target(advanceTo(first.state, 400), [4, 0], { ...ally, vitality: vitality(5000) });
    const late = target(advanceTo(center.state, 510), [5, 1], { ...ally, layer: { type: "AIR" } });
    const end = advanceTo(late.state, 940);
    assert.equal(hp(end, center), 3500);
    assert.equal(hp(end, late), 8700);
    assert.equal(resolveAttack(end, center.ref.get(end)), 10);
    near(resolveAttack(end, late.ref.get(end)), 3);
});
