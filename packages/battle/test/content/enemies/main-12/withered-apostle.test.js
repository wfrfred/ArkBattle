// Contract: [Withered Apostle](../../../../../../docs/content/enemies/main-12/withered-apostle.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

function summon() {
    const parent = spawnEnemy(battle(), "enemy_1321_wdarft", "FLY", { destination: null });
    const casting = advanceTo(parent.state, 301);
    return remove(casting, parent.ref, { reason: "DEATH", killer: null });
}

test("all three airborne seeds appear together at the cast offsets after the apostle dies", () => {
    const before = advanceTo(summon(), 321);
    assert.equal(all(before).toArray().length, 0);
    const born = advanceTo(before, 322);
    const seeds = all(born).toArray();
    assert.deepEqual(seeds.map((seed) => seed.position[0]).sort(), [0, 1, 2]);
    assert.ok(
        seeds.every(
            (seed) => seed.definition.id === "enemy_1269_nhfly" && seed.locomotion.mode === "FLY",
        ),
    );
});

test("a seed dies at release and its projectile still hits the airborne victim", () => {
    const victim = target(summon(), [4, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const fired = advanceUntil(
        victim.state,
        (s) => s.events.some((e) => e.type === "UNIT_REMOVED" && e.reason === "DEATH"),
        45,
    );
    assert.equal(victim.ref.get(fired).vitality.health.hp, 10000);
    const hit = advanceTo(fired, fired.tick + 10);
    assert.equal(victim.ref.get(hit).vitality.health.hp, 9250);
});

test("a stun ending the windup prevents the seed from self-destructing", () => {
    const victim = target(summon(), [4, 1], { side: { value: "ALLY" } });
    const winding = advanceTo(victim.state, 328);
    const seed = all(winding).find((unit) => unit.position[0] === 2);
    const interrupted = install(winding, seed.ref, stun, effectInitial).state;
    const after = advanceTo(interrupted, 350);
    assert.ok(seed.ref.get(after));
    assert.equal(victim.ref.get(after).vitality.health.hp, 10000);
});
