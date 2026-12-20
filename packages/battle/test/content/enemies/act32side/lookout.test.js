// Contract: [Lookout](../../../../../../docs/content/enemies/act32side/lookout.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as damage from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function loss(state, victim) {
    const request = damage.createRequest({
        source: null, target: victim, applyWay: "NONE", attackHit: null,
        parameters: { type: "TRUE", attack: { power: 100 } },
    });
    const hit = damage.deal(state, request).state;
    return victim.get(state).vitality.health.hp - victim.get(hit).vitality.health.hp;
}

test("Lookout exposes only unsheltered opponents within death range for eight seconds", () => {
    const drone = spawnEnemy(battle(), "enemy_1407_hummbd", "FLY");
    const ally = { side: { value: "ALLY" } };
    const open = target(drone.state, [2.7, 1], { ...ally, layer: { type: "AIR" } });
    const outside = target(open.state, [3, 1], ally);
    const covered = target(outside.state, [2, 1], ally);
    const state = install(covered.state, covered.ref, {
        id: "trap_sheltr_mark", group: null, initialize: () => ({}),
    }, effectInitial).state;
    const death = { reason: "DEATH", killer: null };
    const muted = install(state, drone.ref, silence, effectInitial).state;
    assert.equal(loss(remove(muted, drone.ref, death), open.ref), 100);
    assert.equal(loss(remove(state, drone.ref, { reason: "EXIT" }), open.ref), 100);

    const killed = remove(state, drone.ref, death);
    assert.equal(loss(killed, covered.ref), 100);
    assert.equal(loss(killed, outside.ref), 100);
    assert.equal(loss(killed, open.ref), 120);
    const last = advanceTo(killed, 239);
    assert.equal(loss(last, open.ref), 120);
    assert.equal(loss(advanceTo(last, 240), open.ref), 100);
});
