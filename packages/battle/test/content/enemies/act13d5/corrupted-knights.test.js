// Contract: [腐败骑士与凋零骑士](../../../../../../docs/content/enemies/act13d5/corrupted-knights.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attackStarted } from "../../../../dist/content/common/actions/event.js";
import { isContentEvent } from "../../../../dist/core/battle/index.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack, setHitRateContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

const hammer = "enemy_1513_dekght";
const bow = "enemy_1513_dekght_2";
const ally = { side: { value: "ALLY" } };
const death = { reason: "DEATH", killer: null };
const knight = (state, id) => spawnEnemy(state, id, "WALK", { destination: null });
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;

test("only the departure of a real partner enrages the surviving knight in either direction", () => {
    const first = knight(battle(), hammer);
    const alone = advanceTo(first.state, 5);
    assert.equal(resolveAttack(alone, first.ref.get(alone)), 1200);
    const second = knight(alone, bow);
    for (const [owner, partner, power] of [[first, second, 1200], [second, first, 500]]) {
        assert.equal(resolveAttack(second.state, owner.ref.get(second.state)), power);
        const state = remove(second.state, partner.ref, death);
        const survivor = owner.ref.get(state);
        assert.equal(resolveAttack(state, survivor), power * 1.8);
        assert.equal(resolveSpeed(survivor), 200);
        near(resolve(survivor.definition.locomotion.speed, survivor.locomotion.speed, state, survivor) * 30, 1.625);
    }
});

test("the hammer splashes once around its blocker and charges before the triple hit", () => {
    const enemy = knight(battle(), hammer);
    const guard = target(advanceTo(enemy.state, 600), [1, 1], {
        ...ally, blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const adjacent = target(guard.state, [2, 1], ally);
    const diagonal = target(adjacent.state, [2, 2], ally);
    const health = state => [guard, adjacent, diagonal].map(unit => hp(state, unit));
    const missed = update(diagonal.state, enemy.ref, setHitRateContribution("PHYSICAL", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    assert.deepEqual(health(advanceTo(missed, 650)), [10000, 10000, 10000]);
    const charging = advanceTo(diagonal.state, 780);
    assert.deepEqual(health(charging), [8800, 8800, 10000]);
    assert.deepEqual(health(advanceTo(charging, 850)), [5200, 5200, 10000]);
});

test("the archer faces its blocker but replaces only the last arrow with it", () => {
    const unit = {
        ...ally,
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
    };
    const guard = target(battle(), [1.5, 1], {
        ...unit, blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const middle = target(guard.state, [1, 2], unit);
    const left = target(middle.state, [0, 1], unit);
    const enemy = knight(left.state, bow);
    const start = advanceTo(acquire(enemy.state, guard.ref, enemy.ref), 1);
    assert.equal(start.events.find(event => isContentEvent(event, attackStarted)).payload.target, guard.ref);
    assert.equal(enemy.ref.get(start).facing.direction, "RIGHT");
    const launch = advanceTo(start, 31);
    const arrows = Array.from(projectiles.all(launch), arrow => projectiles.resolveTarget(launch, arrow));
    assert.deepEqual(arrows, [left.ref, guard.ref]);
});

test("two ordinary arrows give way to three overlapping bombs that require a living archer", () => {
    const enemy = knight(battle(), bow);
    const center = target(advanceTo(enemy.state, 600), [2, 1], ally);
    const right = target(center.state, [3, 1], ally);
    const above = target(right.state, [2, 2], { ...ally, layer: { type: "AIR" } });
    const units = [center, right, above];
    const first = advanceTo(above.state, 650);
    assert.deepEqual(units.map(unit => hp(first, unit)).sort((a, b) => a - b), [9500, 9500, 10000]);
    const marked = advanceTo(first, 720);
    assert.deepEqual(units.map(unit => hp(marked, unit)), units.map(unit => hp(first, unit)));
    const armed = advanceTo(marked, 762);
    function damage(state) {
        const after = advanceTo(state, 780);
        return units.map(unit => hp(armed, unit) - hp(after, unit));
    }
    assert.deepEqual(damage(armed), [2400, 1600, 1600]);
    assert.deepEqual(damage(remove(armed, enemy.ref, death)), [0, 0, 0]);
});
