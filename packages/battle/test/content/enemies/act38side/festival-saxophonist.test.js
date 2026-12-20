// Contract: [Festival Saxophonist](../../../../../../docs/content/enemies/act38side/festival-saxophonist.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { invisibleImmunity } from "../../../../dist/core/effects/visibility.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("the saxophonist channels a locked Arts and Burn attack only while revealed", () => {
    const ally = target(battle(), [2, 1], { side: { value: "ALLY" }, elemental: elemental(allyBursts) });
    const sax = spawnEnemy(ally.state, "enemy_10034_cnvsax", "WALK", { destination: null });
    const revealed = install(advanceTo(sax.state, 30), sax.ref, invisibleImmunity, effectInitial);
    const firing = state => hasExecution(state, sax.ref, "fire");
    const stats = state => {
        const self = ally.ref.get(state);
        return [self.vitality.health.hp, self.elemental.ep.BURN];
    };
    const ready = advanceTo(revealed.state, 90);
    assert.equal(firing(ready), false);
    assert.deepEqual(stats(ready), [10000, 1000]);
    const first = advanceUntil(ready, state => stats(state)[0] < 10000, 20);
    assert.deepEqual(stats(first), [9870, 935]);
    const next = advanceTo(first, first.tick + 15);
    assert.deepEqual(stats(next), [9740, 870]);
    const hidden = advanceTo(remove(next, revealed.value), next.tick + 15);
    assert.equal(firing(hidden), false);
    assert.deepEqual(stats(hidden), stats(next));
    const again = install(hidden, sax.ref, invisibleImmunity, effectInitial);
    assert.equal(firing(advanceTo(again.state, hidden.tick + 270)), false);
    assert.equal(firing(advanceTo(again.state, hidden.tick + 305)), true);
});
