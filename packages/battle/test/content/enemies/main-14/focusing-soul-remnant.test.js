// Contract: [聚焦魂灵残迹](../../../../../../docs/content/enemies/main-14/focusing-soul-remnant.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import * as effects from "../../../../dist/core/effect/index.js";
import { soulCount } from "../../../../dist/content/enemies/mechanics/soul.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the remnant caps collection at three and spends all souls on one ramping ray", () => {
    const idle = { destination: null };
    const caster = spawnEnemy(battle(), "enemy_1429_lrwzrd", "WALK", idle);
    let state = caster.state;
    const souls = [];
    for (let i = 0; i < 4; i++) {
        const vortex = spawnEnemy(state, "enemy_1428_lrsoul", "WALK", idle);
        souls.push(vortex.ref);
        state = vortex.state;
    }
    const ally = { side: { value: "ALLY" } };
    const diagonal = target(state, [4, 2], ally);
    const ready = advanceTo(diagonal.state, 10);
    assert.equal(soulCount(ready, caster.ref), 3);
    assert.equal(souls.filter((soul) => soul.get(ready)).length, 1);
    const far = target(ready, [6, 1], ally);
    const first = advanceTo(far.state, 17);
    assert.equal(soulCount(first, caster.ref), 0);
    assert.equal(far.ref.get(first).vitality.health.hp, 9840);
    const opposite = target(first, [0, 1], ally);
    const third = advanceTo(opposite.state, 77);
    assert.equal(far.ref.get(third).vitality.health.hp, 9336);
    assert.equal(opposite.ref.get(third).vitality.health.hp, 10000);
    assert.equal(diagonal.ref.get(third).vitality.health.hp, 10000);
    const ended = advanceTo(third, 251);
    assert.equal(resolveAttack(ended, caster.ref.get(ended)), 400);
});

test("a second collector entering during soul storage cannot claim the same vortex", () => {
    const idle = { destination: null };
    const first = spawnEnemy(battle(), "enemy_1429_lrwzrd", "WALK", idle);
    const listener = effects.install(first.state, first.ref, {
        id: "test/second-collector", group: null, initialize: () => ({}),
    }, {
        source: first.ref, scopes: [], expiration: { type: "INFINITE" },
        enabled: true, resistable: false, durable: true,
    });
    let second;
    const ready = effects.setStartedHook(listener.state, listener.value, {
        id: "test/collect", priority: 0,
        invoke(state) {
            const husk = spawnEnemy(state, "enemy_1431_lrmzrd", "WALK", idle);
            second = husk.ref;
            return { state: husk.state, value: undefined };
        },
    });
    const vortex = spawnEnemy(ready, "enemy_1428_lrsoul", "WALK", idle);
    const end = advanceTo(vortex.state, 1);
    assert.ok(second);
    assert.equal(vortex.ref.get(end), undefined);
    assert.equal(soulCount(end, first.ref), 1);
    assert.equal(soulCount(end, second), 0);
});
