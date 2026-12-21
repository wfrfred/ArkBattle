// Contract: [“不眠雪山”](../../../../../../docs/content/enemies/act3autochess/sleepless-mountain.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { kjeragBond, phase } from "../../../../dist/content/enemies/act3autochess/sleepless-mountain/unit.js";
import { standardLocomotion } from "../../../../dist/content/enemies/common/movement.js";
import { blocked } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { healing } from "../../../../dist/core/battle/targeting/index.js";
import { clear, composeEffect, install } from "../../../../dist/core/effect/index.js";
import {
    applyColdForEnemy, blockFree, frozenForEnemy, isAttracted, isCold, isDisarmed,
    isFrozen, isSelfBound, silence,
} from "../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

const hp = (state, unit) => unit.get(state).vitality.health.hp;
const air = { layer: { type: "AIR" } };
const initial = (startPosition) => ({
    facing: { direction: "RIGHT" },
    route: { plan: { startPosition, destination: null, checkpoints: [] }, offset: [0, 0] },
    locomotion: { mode: "WALK" },
});

function mountain(state = battle(), hooks) {
    return spawnEnemy(state, "enemy_9024_acsgnt", "WALK", {
        startPosition: [2, 1], destination: null, hooks,
    });
}

function walker(state, position) {
    return target(state, position, {
        locomotion: standardLocomotion(1),
        route: { alwaysCheckCurrentPoint: false },
        blockable: { volume: 1, restrictions: [] },
    }, initial(position.map(Math.round)));
}

test("the base bond applies without a player and the owner's current stacks refresh every second", () => {
    const bare = mountain();
    near(resolveAttack(bare.state, bare.ref.get(bare.state)), 2250);
    const player = target(battle(), [7, 1], { side: { value: "ALLY" } });
    const snow = mountain(player.state, kjeragBond(current => player.ref.get(current) ? 4 : 0));
    const owner = snow.ref.get(snow.state);
    const hurt = deal(snow.state, createRequest({
        source: null, target: snow.ref, attackHit: null, applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 500 } },
    })).state;
    near(hp(hurt, snow.ref), 35140);
    assert.equal(healing(player.ref.get(hurt))(hurt)(snow.ref.get(hurt)), false);
    const cleared = clear(hurt, snow.ref);
    assert.equal(healing(player.ref.get(cleared))(cleared)(snow.ref.get(cleared)), true);
    near(resolveMaxHp(owner.definition.vitality, snow.ref.get(cleared).vitality), 33000);
    near(resolveAttack(cleared, snow.ref.get(cleared)), 1500);
    near(resolveMaxHp(owner.definition.vitality, owner.vitality), 35640);
    near(resolveAttack(snow.state, owner), 2310);
    const before = advanceTo(remove(snow.state, player.ref, { reason: "EXPIRED" }), 30);
    near(resolveAttack(before, snow.ref.get(before)), 2310);
    const after = advanceTo(before, 31);
    near(resolveAttack(after, snow.ref.get(after)), 2250);
    near(hp(after, snow.ref), 33000);
});

test("Giant shoots an air primary once, splashes only ground at arrival and walks between attacks", () => {
    const main = target(battle(), [4, 1], air);
    const other = target(main.state, [4, 1.5], air);
    const ground = target(other.state, [4, 0.5]);
    const snow = mountain(ground.state);
    const released = advanceTo(snow.state, 23);
    near(hp(released, main.ref), 10000);
    const hit = advanceUntil(released, state => hp(state, main.ref) < 10000, 10);
    const impacts = hit.events.filter(event => event.key?.id === "projectile.impact");
    assert.equal(impacts.length, 1);
    assert.equal(impacts[0].payload.target, main.ref);
    near(hp(hit, main.ref), 7750);
    near(hp(hit, ground.ref), 7750);
    near(hp(hit, other.ref), 10000);
    near(snow.ref.get(hit).position[0], 2);
    assert.ok(snow.ref.get(advanceTo(clear(hit, snow.ref), 85)).position[0] > 2);
});

test("air and block-free units cannot trigger settling, then five enemies can be held", () => {
    const flying = target(battle(), [2, 1.4], air);
    const free = walker(flying.state, [2, 1]);
    const immune = install(free.state, free.ref, blockFree, effectInitial);
    const snow = mountain(immune.state);
    let state = advanceTo(snow.state, 61);
    assert.equal(phase(snow.ref.get(state)), "Giant");
    assert.equal(isSelfBound(state, snow.ref), false);
    for (let i = 0; i < 6; i++) state = walker(state, [2.4, 1]).state;
    const seated = advanceUntil(state, current => isSelfBound(current, snow.ref), 32);
    assert.equal(phase(snow.ref.get(seated)), "SnowyMountain");
    assert.equal(blocked(seated, snow.ref).length, 5);
});

test("PowerAttack prefers frozen ground, breaks all freeze identities per victim before resistance, and leaves Cold", () => {
    const snow = mountain();
    const close = walker(snow.state, [2.4, 1]);
    const frozen = target(close.state, [3, 1], { vitality: vitality(10000, { resistance: attribute(40) }) });
    const chilled = target(frozen.state, [2, 0]);
    const cold = applyColdForEnemy(chilled.state, chilled.ref, snow.ref, 200);
    const primary = install(cold, frozen.ref, frozenForEnemy, effectInitial);
    const started = advanceTo(primary.state, 31);
    const attack = started.events.find(event => event.key?.id === "attack.started");
    assert.equal(attack.payload.target, frozen.ref);
    assert.equal(attack.payload.variant, "PowerAttack");
    const first = applyColdForEnemy(started, close.ref, snow.ref, 100);
    const second = applyColdForEnemy(first, close.ref, snow.ref, 100);
    const composite = composeEffect({ id: "test/frost", group: null, initialize: () => ({}) }, [frozenForEnemy]);
    const extra = install(second, close.ref, composite, effectInitial);
    const before = advanceTo(extra.state, 54);
    near(hp(before, frozen.ref), 10000);
    const hit = advanceTo(before, 55);
    near(hp(hit, frozen.ref), 10000 - 2250 * 3.5 * 0.6);
    near(hp(hit, close.ref), 2125);
    near(hp(hit, chilled.ref), 7750);
    assert.equal(extra.value.get(hit), undefined);
    assert.equal(isFrozen(hit, close.ref), false);
    assert.equal(isCold(hit, chilled.ref), true);

    const cleared = advanceTo(clear(before, snow.ref), 55);
    assert.equal(phase(snow.ref.get(cleared)), "SnowyMountain");
    assert.equal(isSelfBound(cleared, snow.ref), false);
    assert.equal(blocked(cleared, snow.ref).length, 0);
    assert.equal(isFrozen(cleared, frozen.ref), true);
    near(hp(cleared, frozen.ref), 10000 - 1500 * 0.75);
});

test("Attract spends 14 SP even in silence, picks up new entrants and releases them with the cast", () => {
    const snow = mountain();
    const nearEnemy = walker(snow.state, [2.5, 1]);
    const ready = modify(nearEnemy.state, snow.ref, 4, false).state;
    const silenced = install(ready, snow.ref, silence, effectInitial);
    const active = advanceTo(silenced.state, 31);
    assert.equal(isDisarmed(active, snow.ref), true);
    assert.equal(isAttracted(active, nearEnemy.ref), true);
    assert.equal(snow.ref.get(active).skill.sp.value, 1);
    const entrant = walker(active, [3, 1]);
    const moved = advanceTo(entrant.state, 45);
    assert.ok(entrant.ref.get(moved).position[0] < 3);
    const outside = update(moved, entrant.ref, setPosition([6, 1]));
    const retained = advanceTo(outside, 60);
    assert.equal(isAttracted(retained, entrant.ref), true);
    const gone = remove(retained, snow.ref, { reason: "EXPIRED" });
    assert.equal(isAttracted(gone, entrant.ref), false);
    const ended = advanceTo(retained, 181);
    assert.equal(isAttracted(ended, entrant.ref), false);
    assert.equal(isDisarmed(ended, snow.ref), false);
});

test("the last melee release restarts the five-second idle timer before pursuit resumes", () => {
    const snow = mountain();
    const close = target(snow.state, [2.5, 1]);
    const hit = advanceTo(close.state, 55);
    near(hp(hit, close.ref), 7750);
    const drained = modify(hit, snow.ref, -10, false).state;
    const alone = remove(drained, close.ref, { reason: "EXPIRED" });
    const distant = target(alone, [6, 1]);
    const before = advanceTo(distant.state, 234);
    assert.equal(isSelfBound(before, snow.ref), true);
    const midChange = clear(before, snow.ref);
    assert.equal(phase(snow.ref.get(advanceTo(midChange, 235))), "Giant");
    const restored = advanceTo(before, 235);
    assert.equal(phase(snow.ref.get(restored)), "Giant");
    assert.equal(isSelfBound(restored, snow.ref), false);
    assert.ok(snow.ref.get(advanceTo(restored, 269)).position[0] > 2);
});

test("empty Attract delays the return until the cast ends unless clear removes the retry", () => {
    const snow = mountain();
    const close = target(snow.state, [2.5, 1]);
    const hit = advanceTo(close.state, 55);
    const alone = remove(hit, close.ref, { reason: "EXPIRED" });
    const casting = advanceUntil(alone, state => isDisarmed(state, snow.ref), 70);
    const pending = advanceTo(casting, casting.tick + 149);
    assert.equal(isDisarmed(pending, snow.ref), true);
    assert.equal(isSelfBound(pending, snow.ref), true);
    const cleared = clear(pending, snow.ref);
    assert.equal(isDisarmed(cleared, snow.ref), false);
    const idle = advanceTo(cleared, pending.tick + 35);
    assert.equal(phase(snow.ref.get(idle)), "SnowyMountain");
    const next = target(idle, [2.5, 1]);
    near(hp(advanceTo(next.state, idle.tick + 25), next.ref), 8500);
    const restored = advanceUntil(pending, state => phase(snow.ref.get(state)) === "Giant", 34);
    assert.equal(isDisarmed(restored, snow.ref), false);
});
