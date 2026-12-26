// Contract: [集养者](../../../../../../docs/content/enemies/act34side/nucleus-collector.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { isSelfBound, silence, stun, slowDown } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { all, remove as removeUnit } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

function hit(state, receiver, power) {
    return deal(
        state,
        createRequest({
            source: null,
            target: receiver,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power } },
        }),
    ).state;
}

test("only a hit below half health outside silence triggers the self-bind", () => {
    const parent = spawnEnemy(battle(), "enemy_1436_dsdivi", "WALK", { destination: null });
    const half = hit(parent.state, parent.ref, 4000);
    assert.equal(isSelfBound(half, parent.ref), false);
    const muted = install(half, parent.ref, silence, effectInitial);
    const below = hit(muted.state, parent.ref, 10);
    const free = advanceTo(remove(below, muted.value, "EXPIRED"), 1);
    assert.equal(isSelfBound(free, parent.ref), false);
    assert.ok(isSelfBound(hit(free, parent.ref, 1), parent.ref));
});

test("the same variant takes true damage for the missing ratio at release and neither can split again", () => {
    const id = "enemy_1436_dsdivi_2";
    const parent = spawnEnemy(battle(), id, "WALK", {
        destination: null,
        overwrittenData: { attributes: { maxHp: { m_defined: true, m_value: 20000 } } },
    });
    const casting = hit(parent.state, parent.ref, 11000);
    const before = advanceTo(hit(casting, parent.ref, 4000), 55);
    assert.ok(isSelfBound(before, parent.ref));
    const after = advanceTo(before, 56);
    assert.equal(isSelfBound(after, parent.ref), false);
    const child = all(after).find((unit) => unit.ref !== parent.ref);
    assert.equal(child.definition.id, id);
    near(child.vitality.health.hp, 2500);
    assert.ok(
        after.events.some(
            (e) =>
                e.type === "DAMAGE" && e.damageType === "TRUE" && e.target === child.ref,
        ),
    );
    const again = hit(hit(after, parent.ref, 1), child.ref, 1);
    assert.equal([...all(advanceTo(again, 115))].length, 2);
});

test("interrupting a split releases the bind and spends the parent's one chance", () => {
    const parent = spawnEnemy(battle(), "enemy_1436_dsdivi", "WALK", { destination: null });
    const stopped = install(hit(parent.state, parent.ref, 5000), parent.ref, stun, effectInitial);
    const free = remove(stopped.state, stopped.value, "EXPIRED");
    assert.equal(isSelfBound(free, parent.ref), false);
    assert.equal([...all(advanceTo(hit(free, parent.ref, 1), 65))].length, 1);
});

test("a collector launches a tracking Arts attack before contact", () => {
    const ally = target(battle(), [2.5, 1], { side: { value: "ALLY" } });
    const parent = spawnEnemy(ally.state, "enemy_1436_dsdivi", "WALK", { destination: null });
    const flight = advanceTo(parent.state, 9);
    assert.equal(flight.battlefield.projectiles.size, 1);
    const hit = advanceUntil(flight, (s) => s.events.some((e) => e.type === "DAMAGE"), 12);
    assert.equal(hit.events.find((e) => e.type === "DAMAGE").damageType, "ARTS");
});

test("slowing the collector midway delays the split's remaining cast time", () => {
    const parent = spawnEnemy(battle(), "enemy_1436_dsdivi", "WALK", { destination: null });
    const casting = advanceTo(hit(parent.state, parent.ref, 5000), 26);
    const slow = slowDown({ key: "test/slow", ratioPerStack: 0.5, maxStacks: 1 });
    const delayed = install(casting, parent.ref, slow, { ...effectInitial, stackCount: 1 }).state;
    assert.equal([...all(advanceTo(delayed, 85))].length, 1);
    assert.equal([...all(advanceTo(delayed, 86))].length, 2);
});

test("a hatched collector can split once, without passing on the breeder's speed bonus", () => {
    const breeder = spawnEnemy(battle([], { rngState: 1 }), "enemy_1437_dsfull", "WALK", {
        destination: null,
    });
    const hatched = removeUnit(breeder.state, breeder.ref, { reason: "DEATH", killer: null });
    const [parent] = all(hatched);
    assert.equal(parent.definition.id, "enemy_1436_dsdivi");
    const split = advanceTo(hit(hatched, parent.ref, 5000), 56);
    const child = all(split).find((unit) => unit.ref !== parent.ref);
    assert.equal(child.definition.id, parent.definition.id);
    near(resolve(child.definition.locomotion.speed, child.locomotion.speed, split, child), 1 / 30);
});

test("while blocked, the collector uses its Arts shot against the blocker instead of a newer target", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const parent = spawnEnemy(guard.state, "enemy_1436_dsdivi", "WALK", { destination: null });
    const bait = target(advanceTo(parent.state, 1), [2, 1], { side: { value: "ALLY" } });
    const after = advanceTo(bait.state, 68);
    assert.equal(guard.ref.get(after).vitality.health.hp, 9620);
    assert.equal(bait.ref.get(after).vitality.health.hp, 10000);
});
