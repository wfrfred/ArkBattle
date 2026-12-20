// Contract: [矩兽](../../../../../../docs/content/enemies/rogue-5/ju-beast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import * as damage from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { clear, duration, install } from "../../../../dist/core/effect/index.js";
import { isStunned, resistance, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { blockable, blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = {
    side: { value: "ALLY" },
    profession: { base: "DEFENDER", sub: "PROTECTOR", extra: [] },
};
const guard = {
    ...ally,
    blocker: { calculateOffset, capacity: 3, rule: blocker.ground, restrictions: [] },
};

function hit(state, target, type, power) {
    return damage.deal(state, damage.createRequest({
        source: null, target, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } },
    })).state;
}

test("Ju Beast switches mitigation when blocked and breaks a three-slot block at half HP", () => {
    const beast = spawnEnemy(battle(), "enemy_2124_dyjsfg", "WALK");
    const moving = advanceTo(beast.state, 6);
    const hp = state => beast.ref.get(state).vitality.health.hp;
    assert.equal(hp(moving) - hp(hit(moving, beast.ref, "PHYSICAL", 2000)), 100);
    const defender = target(moving, [1, 1], guard);
    const stopped = advanceTo(defender.state, 12);
    assert.equal(hp(stopped) - hp(hit(stopped, beast.ref, "PHYSICAL", 2000)), 650);
    const empowered = advanceTo(hit(stopped, beast.ref, "TRUE", hp(stopped) / 2), 13);
    assert.equal(beast.ref.get(empowered).blockable.relation, null);
    assert.equal(defender.ref.get(advanceTo(empowered, 76)).vitality.health.hp, 3250);
});

test("Ju Beast's innate duration factor multiplies ordinary status resistance", () => {
    const beast = spawnEnemy(battle(), "enemy_2124_dyjsfg", "WALK");
    const resistant = install(beast.state, beast.ref, resistance(0.5), effectInitial).state;
    const stunned = install(resistant, beast.ref, stun, {
        ...effectInitial, resistable: true, expiration: duration(100),
    }).state;
    assert.equal(isStunned(advanceTo(stunned, 9), beast.ref), true);
    assert.equal(isStunned(advanceTo(stunned, 10), beast.ref), false);
});

test("a new block triggers another shockwave within the cooldown, independently of periodic damage", () => {
    const beast = spawnEnemy(battle(), "enemy_2124_dyjsfg", "WALK", { destination: null });
    const defender = target(beast.state, [1, 1], guard);
    const blocked = acquire(defender.state, defender.ref, beast.ref);
    const first = advanceTo(blocked, 35);
    const hp = state => defender.ref.get(state).vitality.health.hp;
    assert.equal(hp(first), 7000);
    const reblocked = acquire(blockable.release(first, beast.ref), defender.ref, beast.ref);
    assert.equal(hp(advanceTo(reblocked, 74)), 4000);
    assert.equal(hp(advanceTo(blocked, 76)), 5500);
});

test("Ju Beast marks existing targets on departure and a cleanse removes only that target’s mark", () => {
    const beast = spawnEnemy(battle(), "enemy_2124_dyjsfg", "WALK");
    const enemy = target(beast.state, [4, 1]);
    const defender = target(enemy.state, [5, 1], ally);
    const cleansed = target(defender.state, [6, 1], ally);
    const gone = clear(remove(cleansed.state, beast.ref, { reason: "EXIT" }), cleansed.ref);
    const late = target(advanceTo(gone, 23), [2, 1], ally);
    assert.ok(enemy.ref.get(late.state));
    const blast = advanceTo(late.state, 24);
    assert.equal(enemy.ref.get(blast), undefined);
    assert.equal(defender.ref.get(blast).vitality.health.hp, 7000);
    assert.equal(cleansed.ref.get(blast).vitality.health.hp, 10000);
    assert.equal(late.ref.get(blast).vitality.health.hp, 10000);
});
