// Contract: [冲击之械](../../../../../../docs/content/enemies/act3autochess/impact-machine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { launch, phase } from "../../../../dist/content/enemies/act3autochess/impact-machine/unit.js";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { groundBound, isBlockFree, isGroundBound, isSelfBound } from "../../../../dist/core/effects/abnormal/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

const resolve = createEnemyResolver(enemyDatabase);
const ally = { side: { value: "ALLY" } };
const operator = { ...ally, profession: { base: "GUARD", sub: "LORD", extra: [] } };
const hp = (state, unit) => unit.get(state).vitality.health.hp;
const x = (state, unit) => unit.get(state).position[0];

function machine(left = false, offset = [0, 0]) {
    const { definition } = resolve({ id: "enemy_9027_acfnca", level: 0, overwrittenData: null });
    const startPosition = [left ? 6 : 1, 1];
    const destination = { type: "EXIT", position: [left ? 1 : 6, 1], requireFinish: true };
    return spawn(battle(), definition, startPosition, {
        facing: { direction: left ? "LEFT" : "RIGHT" },
        route: { plan: { startPosition, destination, checkpoints: [] }, offset },
        locomotion: { mode: "WALK" },
    });
}

function hit(state, unit, power) {
    return deal(state, createRequest({
        source: null, target: unit, attackHit: null, applyWay: "NONE",
        parameters: { type: "PHYSICAL", attack: { power } },
    })).state;
}

function until(state, unit, expected) {
    return advanceUntil(state, current => phase(unit.get(current)) === expected, 330);
}

test("startup guards the plate and only an explicit launch unlocks its flight", () => {
    const { state, ref } = machine();
    const early = launch(advanceTo(state, 74), ref);
    assert.equal(phase(ref.get(early)), "STARTING");
    const ready = advanceTo(early, 1400);
    assert.equal(phase(ref.get(ready)), "DOCKED");
    near(x(ready, ref), 1);
    assert.ok(isSelfBound(ready, ref));
    const fired = launch(ready, ref);
    assert.equal(phase(ref.get(fired)), "LAUNCHING");
    near(x(advanceTo(fired, 1425), ref), 1);
    const flight = advanceTo(launch(advanceTo(fired, 1410), ref), 1455);
    assert.equal(phase(ref.get(flight)), "MOVING");
    assert.equal(isSelfBound(flight, ref), false);
    near(x(flight, ref), 2, 0.1);
    near(hp(hit(flight, ref, 5000), ref), 120000);
    const falling = until(flight, ref, "FALLING");
    near(x(falling, ref), 6);
    const landed = until(falling, ref, "STOPPED");
    assert.equal(phase(ref.get(launch(landed, ref))), "STOPPED");
    assert.ok(isBlockFree(landed, ref));
    assert.equal(unbalance.applyImpulse(landed, ref, [1, 0]).value, null);
    const grounded = install(landed, ref, groundBound, effectInitial);
    assert.equal(isGroundBound(grounded.state, ref), false);
});

test("the last operator stops the plate and the smash samples both layers at frame 33", () => {
    const { state, ref } = machine();
    const guard = target(state, [3, 2], operator);
    const token = target(guard.state, [5, 1], ally);
    const far = target(token.state, [5, 3], operator);
    const falling = until(launch(advanceTo(far.state, 75), ref), ref, "FALLING");
    const column = x(falling, ref);
    near(column, 3, 0.26);
    const air = target(falling, [column, 0], { ...ally, layer: { type: "AIR" } });
    const outside = target(air.state, [column + 0.61, 1], ally);
    const before = advanceTo(outside.state, falling.tick + 32);
    near(hp(before, guard.ref), 10000);
    const impact = advanceTo(before, falling.tick + 33);
    near(hp(impact, guard.ref), 9200);
    near(hp(impact, air.ref), 9200);
    near(hp(impact, outside.ref), 10000);
    near(hp(impact, token.ref), 10000);
    near(hp(impact, far.ref), 10000);
    near(hp(hit(impact, ref, 5000), ref), 120000);
    const landed = advanceTo(impact, falling.tick + 90);
    assert.equal(phase(ref.get(landed)), "STOPPED");
    near(x(landed, ref), column);
    near(hp(hit(landed, ref, 5000), ref), 116400);
});

test("five distinct passes trigger an early leftward landing despite a farther operator", () => {
    const plate = machine(true);
    let state = plate.state;
    for (const position of [[5, 0], [5, 1], [5, 2], [4, 0], [1, 1]]) {
        state = target(state, position, operator).state;
    }
    const four = target(state, [4, 1], ally);
    const five = target(state, [4, 1], operator);
    const fall = current => until(launch(advanceTo(current, 75), plate.ref), plate.ref, "FALLING");
    near(x(fall(four.state), plate.ref), 1, 0.26);
    near(x(fall(five.state), plate.ref), 4, 0.26);
});

test("actual HP loss queues fractional reverse motion with carry and a per-tick cap", () => {
    const { state, ref } = machine(true);
    const landed = until(launch(advanceTo(state, 75), ref), ref, "STOPPED");
    const first = hit(landed, ref, 1650);
    near(x(first, ref), 1);
    const step = advanceTo(first, first.tick + 1);
    near(x(step, ref), 1 + 0.5 / 30);
    const spent = advanceTo(step, step.tick + 5);
    near(x(spent, ref), 1.025);
    const second = hit(spent, ref, 1650);
    const resting = advanceTo(second, second.tick + 30);
    near(x(resting, ref), 1.075);
});

test("recoil reflects at a blocked boundary and consumes the remaining offset", () => {
    const { state, ref } = machine();
    const landed = until(launch(advanceTo(state, 75), ref), ref, "STOPPED");
    const charged = hit(landed, ref, 68000);
    const edge = advanceTo(charged, charged.tick + 390);
    const reflected = advanceTo(edge, edge.tick + 1);
    assert.ok(x(reflected, ref) > x(edge, ref));
    const resting = advanceTo(reflected, reflected.tick + 20);
    near(x(resting, ref), -0.5, 0.02);
    near(x(advanceTo(resting, resting.tick + 5), ref), x(resting, ref));
});

test("a locked landing column cannot hold the plate past an offset destination", () => {
    const { state, ref } = machine(false, [-0.25, 0]);
    const guard = target(state, [6, 1], operator);
    const falling = until(launch(advanceTo(guard.state, 75), ref), ref, "FALLING");
    near(x(falling, ref), 5.75);
});
