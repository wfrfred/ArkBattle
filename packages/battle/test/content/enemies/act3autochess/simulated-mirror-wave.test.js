// Contract: [Simulated Mirror Wave](../../../../../../docs/content/enemies/act3autochess/simulated-mirror-wave.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { clear, install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { allyUntargetable } from "../../../../dist/core/effects/visibility.js";
import { resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Mirror Wave sends its death projectile to the lowest RES ally even through ally untargetability", () => {
    const high = target(battle(), [1.1, 1], { vitality: vitality(1000, { resistance: attribute(25) }) });
    const low = target(high.state, [2, 1], { layer: { type: "AIR" } });
    const hidden = install(low.state, low.ref, allyUntargetable, effectInitial);
    const wave = spawnEnemy(hidden.state, "enemy_9031_acrefd", "WALK");
    const kill = state => remove(state, wave.ref, { reason: "DEATH", killer: null });
    const stats = state => [low, high].map(unit => resolveResistance(state, unit.ref.get(state)));
    const fired = kill(wave.state);
    assert.deepEqual(stats(fired), [0, 25]);
    assert.deepEqual(stats(advanceTo(fired, 12)), [10, 25]);
    assert.deepEqual(stats(advanceTo(kill(clear(wave.state, wave.ref)), 12)), [0, 25]);
    const muted = install(wave.state, wave.ref, silence, effectInitial);
    assert.deepEqual(stats(advanceTo(kill(muted.state), 12)), [0, 25]);
});
