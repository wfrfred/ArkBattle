// Contract: [Sarkaz Withered Tank](../../../../../../docs/content/enemies/main-11/sarkaz-withered-tank.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { targetApplied } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../dist/core/hook.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("the tank spends full SP on parallel shells and only normal releases recharge it", () => {
    const ally = { side: { value: "ALLY" } };
    const tank = spawnEnemy(battle(), "enemy_1272_nhtank", "WALK", { destination: null });
    const sp = (s) => tank.ref.get(s).skill.sp.value;
    const idle = advanceTo(tank.state, 4);
    assert.equal(sp(idle), 2);
    const primary = target(idle, [2, 1], ally);
    const airborne = target(primary.state, [2, 2], { ...ally, layer: { type: "AIR" } });
    const release = (state) =>
        advanceUntil(state, (s) => s.events.some((e) => e.type === "ACTION_RELEASED"), 150);
    const first = release(airborne.state);
    assert.equal(sp(first), 0);
    assert.deepEqual(
        projectiles
            .all(first)
            .map((p) => p.definition.id)
            .toArray(),
        ["projectile_enemy_nhtank", "projectile_enemy_nhtank_polluted"],
    );
    const hit = advanceTo(first, first.tick + 10);
    assert.equal(primary.ref.get(hit).vitality.health.hp, 9250);
    const normal = release(hit);
    assert.equal(sp(normal), 1);
    const second = release(normal);
    assert.equal(sp(second), 2);
    assert.equal(sp(release(second)), 0);
    const after = advanceTo(remove(first, tank.ref, { reason: "RETREAT" }), first.tick + 70);
    assert.equal(airborne.ref.get(after).vitality.health.hp, 9900);
});

test("pollution at a lost target's position keeps kill credit when the tank dies", () => {
    const primary = target(battle(), [3, 1], { side: { value: "ALLY" } });
    const tank = spawnEnemy(primary.state, "enemy_1272_nhtank", "WALK", { destination: null });
    const windup = advanceTo(tank.state, 5);
    const gone = remove(windup, primary.ref, { reason: "RETREAT" });
    const pulses = [];
    const next = target(gone, [4, 1], {
        side: { value: "ALLY" },
        hooks: Hooks.empty().set(targetApplied, {
            id: "pollution",
            priority: 0,
            accepts: (_, { request }) => request.attackType === "BUFF",
            invoke(state, { request }) {
                pulses.push(request);
                return { state, value: undefined };
            },
        }),
    });
    const impact = advanceTo(next.state, 65);
    assert.equal(next.ref.get(impact).vitality.health.hp, 9950);
    assert.equal(pulses[0].source, tank.ref);
    advanceTo(remove(impact, tank.ref, { reason: "DEATH", killer: null }), 95);
    assert.equal(pulses[1].source, null);
    assert.equal(pulses[1].killer, tank.ref);
});
