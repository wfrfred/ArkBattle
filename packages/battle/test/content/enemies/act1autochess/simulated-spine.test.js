// Contract: [Simulated Spine](../../../../../../docs/content/enemies/act1autochess/simulated-spine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { invisibleImmunity } from "../../../../dist/core/effects/visibility.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Spine switches its release frame and target count with actual invisibility", () => {
    const enemy = spawnEnemy(battle(), "enemy_9008_acbunn", "WALK", { destination: null });
    const detected = install(enemy.state, enemy.ref, invisibleImmunity, effectInitial);
    function volley(initial) {
        let state = advanceTo(initial, 20);
        const allies = [];
        for (const x of [1.3, 1.6, 2]) {
            const ally = target(state, [x, 1], { side: { value: "ALLY" } });
            allies.push(ally.ref);
            state = ally.state;
        }
        const hit = tick => {
            const current = advanceTo(state, tick);
            return allies.filter(ref => ref.get(current).vitality.health.hp < 10000).length;
        };
        return [hit(41), hit(50)];
    }
    assert.deepEqual(volley(detected.state), [0, 1]);
    assert.deepEqual(volley(remove(advanceTo(detected.state, 10), detected.value)), [3, 3]);
});
