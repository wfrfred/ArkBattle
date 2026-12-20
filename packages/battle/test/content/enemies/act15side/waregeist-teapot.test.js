// Contract: [烹泉、沏虹](../../../../../../docs/content/enemies/act15side/waregeist-teapot.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { resistance, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = {
    side: { value: "ALLY" },
    action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
    vitality: vitality(10000, { resistance: attribute(50) }),
};
const death = { reason: "DEATH", killer: null };

test("the teapot tracks a ground target with an Arts shot that outlives its source", () => {
    const enemy = spawnEnemy(battle(), "enemy_1203_sfhu", "WALK", { destination: null });
    const ground = target(enemy.state, [2.8, 1], ally);
    const air = target(ground.state, [1, 1], { ...ally, layer: { type: "AIR" } });
    const fired = advanceTo(air.state, 24);
    assert.equal(ground.ref.get(fired).vitality.health.hp, 10000);
    const hit = advanceTo(remove(fired, enemy.ref, death), 42);
    assert.equal(ground.ref.get(hit).vitality.health.hp, 9860);
    assert.equal(air.ref.get(hit).vitality.health.hp, 10000);
});

test("the blast hits after death and its resistible slow survives damage prevention", () => {
    const enemy = spawnEnemy(battle(), "enemy_1203_sfhu_2", "WALK");
    const guard = target(enemy.state, [2, 1], ally);
    const other = target(guard.state, [1, 2], ally);
    const protectedGuard = install(other.state, guard.ref, blockOnce(), effectInitial).state;
    const ready = install(protectedGuard, guard.ref, resistance(0.5), effectInitial).state;
    const died = remove(ready, enemy.ref, death);
    const speed = (state, unit) => resolveSpeed(unit.get(state));
    assert.equal(speed(advanceTo(died, 30), guard.ref), 100);
    const hit = advanceTo(died, 31);
    assert.equal(other.ref.get(hit).vitality.health.hp, 9820);
    assert.equal(guard.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(speed(hit, guard.ref), 50);
    const halfway = advanceTo(hit, 256);
    assert.equal(speed(halfway, guard.ref), 100);
    assert.equal(speed(halfway, other.ref), 50);
    assert.equal(speed(advanceTo(halfway, 481), other.ref), 100);
});

test("silence suppresses only the blast and all four tea vessels require Arts or true damage", () => {
    for (const [suffix, hp] of [
        ["", 4],
        ["_2", 6],
    ]) {
        const enemy = spawnEnemy(battle(), "enemy_1203_sfhu" + suffix, "WALK");
        const guard = target(enemy.state, [1, 1], ally);
        const silenced = install(guard.state, enemy.ref, silence, effectInitial).state;
        let state = advanceTo(remove(silenced, enemy.ref, death), 32);
        assert.equal(guard.ref.get(state).vitality.health.hp, 10000);
        assert.equal(resolveSpeed(guard.ref.get(state)), 100);
        const vessels = all(state)
            .filter((unit) => unit.definition.id === "enemy_1204_msfhu" + suffix)
            .toArray();
        assert.equal(vessels.length, 4);
        const vessel = vessels[0].ref;
        for (const [type, expected] of [
            ["PHYSICAL", hp],
            ["ARTS", hp - 1],
            ["TRUE", hp - 2],
        ]) {
            state = deal(
                state,
                createRequest({
                    source: guard.ref,
                    target: vessel,
                    attackHit: null,
                    applyWay: "NONE",
                    attackType: "BUFF",
                    parameters: { type, attack: { power: 500 } },
                }),
            ).state;
            assert.equal(vessel.get(state).vitality.health.hp, expected);
        }
    }
});
