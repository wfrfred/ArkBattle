// Contract: [Simulated Parasite](../../../../../../docs/content/enemies/act1autochess/simulated-parasite.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { deal } from "../../../../dist/core/battle/resource/ep/damage/index.js";
import { isSelfBound } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("the parasite amplifies injury, spreads the actual burst in a cross and detaches with its source", () => {
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const guard = target(battle(), [1, 1], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const next = target(guard.state, [2, 1], ally);
    const diagonal = target(next.state, [2, 2], ally);
    const enemy = spawnEnemy(diagonal.state, "enemy_9007_acelem", "WALK");
    const attached = advanceTo(enemy.state, 32);
    assert.equal(isSelfBound(attached, enemy.ref), true);
    assert.equal(guard.ref.get(attached).vitality.health.hp, 9820);
    const injure = state => deal(state, {
        source: null, target: guard.ref, nature: "DAMAGE", applyWay: "NONE", attackType: "NONE",
        parameters: { type: "NEURAL", power: 800 },
    }).state;
    const burst = injure(attached);
    assert.equal(next.ref.get(burst).elemental.recovery?.type, "NEURAL");
    assert.equal(diagonal.ref.get(burst).elemental.recovery, null);
    const freed = injure(remove(attached, enemy.ref, { reason: "DEATH", killer: null }));
    assert.equal(guard.ref.get(freed).elemental.recovery, null);
    assert.equal(guard.ref.get(freed).elemental.ep.NEURAL, 200);
});
