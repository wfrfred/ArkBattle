// Contract: [sinful-chimera](../../../../../../docs/content/enemies/main-14/sinful-chimera.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isForceDisarmed } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveRecoveryMultiplier } from "../../../../dist/core/unit/capability/skill/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";
import { definition } from "../../../helpers/skill.js";

const id = "enemy_1425_lrcmra";
const guard = {
    side: { value: "ALLY" },
    blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
};

function expose(chimera, key) {
    return install(chimera.state, chimera.ref, {
        id: key, group: null, initialize: () => ({}),
    }, effectInitial).state;
}

test("unrelated pollution does not disarm the chimera or change its physical melee", () => {
    const ally = target(battle(), [1, 1], guard);
    const chimera = spawnEnemy(ally.state, id, "WALK");
    const hit = advanceUntil(expose(chimera, "enemy/pollution"), s => s.events.some(e => e.type === "DAMAGE"), 40);
    assert.equal(hit.events.find(e => e.type === "DAMAGE").damageType, "PHYSICAL");
});

test("a storm mark interrupts melee, forces disarm through casting and converts subsequent attacks to Arts", () => {
    const ally = target(battle(), [1, 1], guard);
    const chimera = spawnEnemy(ally.state, id, "WALK");
    const casting = advanceTo(expose(chimera, "enemy_bigstorm[mark]"), 40);
    assert.ok(isForceDisarmed(casting, chimera.ref));
    assert.equal(ally.ref.get(casting).vitality.health.hp, 10000);
    const hit = advanceUntil(casting, s => s.events.some(e => e.type === "DAMAGE" && e.damageType === "ARTS"), 100);
    assert.equal(isForceDisarmed(hit, chimera.ref), false);
    assert.equal(hit.events.find(e => e.type === "DAMAGE" && e.damageType === "ARTS").amount, 800);
});

test("the converted aura propagates to the other variant and penalizes ground targets only while in contact", () => {
    const ally = target(battle(), [2, 1], { side: { value: "ALLY" }, skill: { definition: definition() } });
    const air = target(ally.state, [2, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const other = spawnEnemy(air.state, "enemy_1425_lrcmra_2", "WALK", { destination: null });
    const chimera = spawnEnemy(other.state, id, "WALK", { destination: null });
    const inside = advanceTo(expose(chimera, "buff_originum[tile]"), 92);
    assert.ok(isForceDisarmed(inside, other.ref));
    assert.equal(ally.ref.get(inside).vitality.health.hp, 9950);
    assert.equal(air.ref.get(inside).vitality.health.hp, 10000);
    near(resolveRecoveryMultiplier(inside, ally.ref.get(inside)), 0.2);
    const outside = advanceTo(update(inside, ally.ref, setPosition([5, 1])), 120);
    assert.equal(resolveRecoveryMultiplier(outside, ally.ref.get(outside)), 1);
    assert.equal(ally.ref.get(outside).vitality.health.hp, 9950);
});
