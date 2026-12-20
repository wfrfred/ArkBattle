// Contract: [Auspicious Parrot](../../../../../../docs/content/enemies/act39side/auspicious-parrot.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { frozenForEnemy, groundBound, isFrozen, isStunned, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { resolveType } from "../../../../dist/core/unit/capability/layer/index.js";
import { unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

const parrot = () => spawnEnemy(battle(), "enemy_10045_parrot", "WALK", { destination: null });

function hit(state, target, nature = "DAMAGE") {
    return deal(state, createRequest({
        source: null, target, nature, attackHit: null, applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 100 } },
    })).state;
}

function speed(state, ref) {
    const unit = ref.get(state);
    return resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
}

test("the first incoming damage starts the sprint even if blocked, without refresh or a trigger on loss", () => {
    const { state, ref } = parrot();
    const base = speed(state, ref);
    const loss = hit(state, ref, "LOSS");
    assert.equal(speed(loss, ref), base);
    const first = hit(install(loss, ref, blockOnce(), effectInitial).state, ref);
    assert.equal(speed(first, ref), base * 3);
    const second = hit(advanceTo(first, 90), ref);
    assert.equal(speed(advanceTo(second, 149), ref), base * 3);
    assert.equal(speed(hit(advanceTo(second, 150), ref), ref), base);
});

test("grounding ends the sprint and holds the walking parrot down without resetting its first hit", () => {
    const { state, ref } = parrot();
    assert.equal(ref.get(state).locomotion.mode, "WALK");
    assert.equal(resolveType(ref.get(state)), "AIR");
    const landed = install(hit(state, ref), ref, groundBound, { ...effectInitial, expiration: duration(1) }).state;
    assert.equal(speed(landed, ref), speed(state, ref));
    const waiting = advanceTo(landed, 239);
    assert.equal(resolveType(ref.get(waiting)), "GROUND");
    assert.ok(isStunned(waiting, ref));
    const flying = advanceTo(waiting, 240);
    assert.equal(resolveType(ref.get(flying)), "AIR");
    assert.equal(speed(hit(flying, ref), ref), speed(state, ref));
});

test("a stun lands the parrot immediately and damage on the ground leaves the sprint available", () => {
    const { state, ref } = parrot();
    const down = install(state, ref, stun, { ...effectInitial, expiration: duration(1) }).state;
    assert.equal(resolveType(ref.get(down)), "GROUND");
    const flying = advanceTo(hit(down, ref), 240);
    assert.equal(speed(hit(flying, ref), ref), speed(state, ref) * 3);
});

test("overlapping freezes keep the parrot airborne until the last thaw check", () => {
    const { state, ref } = parrot();
    const first = install(state, ref, frozenForEnemy, { ...effectInitial, expiration: duration(2) }).state;
    const second = install(first, ref, frozenForEnemy, { ...effectInitial, expiration: duration(5) }).state;
    const frozen = advanceTo(second, 4);
    assert.ok(isFrozen(frozen, ref));
    assert.equal(resolveType(ref.get(frozen)), "AIR");
    const thawed = advanceTo(frozen, 5);
    assert.equal(isFrozen(thawed, ref), false);
    assert.equal(resolveType(ref.get(thawed)), "AIR");
    const landed = advanceTo(thawed, 6);
    assert.equal(resolveType(ref.get(landed)), "GROUND");
    assert.ok(isStunned(advanceTo(landed, 9), ref));
    assert.equal(resolveType(ref.get(advanceTo(landed, 246))), "AIR");
});

test("only the flight mode rejects a displacement impulse", () => {
    const { state, ref } = parrot();
    assert.equal(unbalance.applyImpulse(state, ref, [1, 0]).value, null);
    const down = install(state, ref, stun, { ...effectInitial, expiration: duration(1) }).state;
    assert.ok(unbalance.applyImpulse(down, ref, [1, 0]).value);
});
