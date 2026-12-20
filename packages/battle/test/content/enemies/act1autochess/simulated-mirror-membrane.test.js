// Contract: [Simulated Mirror Membrane](../../../../../../docs/content/enemies/act1autochess/simulated-mirror-membrane.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";

test("silence ends the membrane permanently while refraction recovers", () => {
    const enemy = spawnEnemy(battle(), "enemy_9011_acrefr", "WALK");
    const stats = state => {
        const self = enemy.ref.get(state);
        return [self.vitality.health.hp, resolveResistance(state, self)];
    };
    assert.deepEqual(stats(enemy.state), [36000, 70]);
    const muted = install(enemy.state, enemy.ref, silence, effectInitial);
    assert.deepEqual(stats(muted.state), [18000, 0]);
    assert.deepEqual(stats(remove(muted.state, muted.value)), [18000, 70]);
});
