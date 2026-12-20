// Contract: [Simulated Regeneration](../../../../../../docs/content/enemies/act1autochess/simulated-regeneration.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { install } from "../../../../dist/core/effect/index.js";
import { setMaxHpContribution } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../dist/core/unit/index.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

function strike(state, ref, type = "TRUE", power = 100) {
    return damage(state, {
        source: null,
        target: ref,
        attackHit: null,
        parameters: parameters(power, type),
    });
}

test("Regeneration grants nearby enemies five successful physical or Arts blocks on entering puppet form", () => {
    const enemy = spawnEnemy(battle(), "enemy_9010_acpupp", "WALK", { destination: null });
    const near = target(enemy.state, [2, 1], { layer: { type: "AIR" } });
    const far = target(near.state, [3, 1]);
    const ally = target(far.state, [2, 1], { side: { value: "ALLY" } });
    const prepared = install(ally.state, near.ref, blockOnce(), effectInitial).state;
    let state = strike(prepared, enemy.ref, "TRUE", 13000).state;
    assert.equal(strike(state, far.ref, "ARTS").value.type, "APPLIED");
    assert.equal(strike(state, ally.ref, "PHYSICAL").value.type, "APPLIED");
    state = remove(state, enemy.ref, { reason: "RETREAT" });
    const first = strike(state, near.ref, "PHYSICAL");
    assert.equal(first.value.type, "CANCELLED");
    const bypass = strike(first.state, near.ref, "TRUE");
    assert.equal(bypass.value.type, "APPLIED");
    state = bypass.state;
    for (const type of ["ARTS", "PHYSICAL", "ARTS", "PHYSICAL", "ARTS"]) {
        const blocked = strike(state, near.ref, type);
        assert.equal(blocked.value.type, "CANCELLED");
        state = blocked.state;
    }
    assert.equal(strike(state, near.ref, "ARTS").value.type, "APPLIED");
});

test("Regeneration retains block immunity after birth protection ends but dies on the fifteenth hit", () => {
    const enemy = spawnEnemy(battle(), "enemy_9010_acpupp", "WALK");
    const puppet = strike(enemy.state, enemy.ref, "TRUE", 15000).state;
    const guard = target(puppet, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    let state = advanceTo(guard.state, 40);
    assert.equal(enemy.ref.get(state).blockable.relation, null);
    assert.ok(enemy.ref.get(state).position[0] > 1);
    for (let n = 0; n < 14; n++) {
        state = strike(state, enemy.ref, "PHYSICAL", 1000).state;
    }
    assert.equal(enemy.ref.get(state).vitality.health.hp, 1);
    assert.equal(strike(state, enemy.ref).value.killed, true);
});

test("Max HP bonuses apply to both the half-health return and the next puppet form", () => {
    const enemy = spawnEnemy(battle(), "enemy_9010_acpupp", "WALK", { destination: null });
    const boosted = update(enemy.state, enemy.ref, setMaxHpContribution({
        id: "test/max-hp", group: null, value: [modifier({ multiplier: 1, finalAddition: 8 })],
    }));
    const lethal = (state) => strike(state, enemy.ref, "TRUE", 30000).state;
    const puppet = lethal(boosted);
    const back = advanceTo(puppet, 451);
    assert.equal(enemy.ref.get(back).vitality.health.hp, 12004);
    const ordinary = strike(back, enemy.ref).state;
    assert.equal(enemy.ref.get(ordinary).vitality.health.hp, 11904);
    assert.equal(enemy.ref.get(lethal(ordinary)).vitality.health.hp, 38);
});

test("positive adjustments leave hit counts intact and restore HP after rebirth", () => {
    const enemy = spawnEnemy(battle(), "enemy_9010_acpupp", "WALK", { destination: null });
    let state = advanceTo(strike(enemy.state, enemy.ref, "TRUE", 15000).state, 2);
    for (let n = 0; n < 8; n++) {
        state = strike(state, enemy.ref).state;
    }
    const request = { source: null, target: enemy.ref, killer: null, delta: 400 };
    const puppet = applyAdjustment(state, request);
    assert.equal(puppet.value.type, "APPLIED");
    assert.equal(puppet.value.received.amount, 400);
    assert.equal(enemy.ref.get(puppet.state).vitality.health.hp, 7);
    const recovered = applyAdjustment(advanceTo(puppet.state, 451), request);
    assert.equal(enemy.ref.get(recovered.state).vitality.health.hp, 6400);
});
