// Contract: [Temporary Sound Engineer](../../../../../../docs/content/enemies/act43side/temporary-sound-engineer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceUntil, target } from "../../../helpers/scenario.js";

test("the sound engineer applies Neural injury before HP reception only outside filming", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
        elemental: elemental(allyBursts),
    });
    const engineer = spawnEnemy(guard.state, "enemy_10094_crstf", "WALK");
    const shooting = { id: "env_act43side[shooting]", group: null, initialize: () => ({}) };
    const filming = install(engineer.state, engineer.ref, shooting, effectInitial).state;
    function firstHit(state) {
        const hit = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 20);
        return hit.events.filter(e => e.type === "DAMAGE" || e.type === "ELEMENTAL_INJURY")
            .map(e => [e.elementType ?? e.damageType, e.amount]);
    }

    assert.deepEqual(firstHit(engineer.state), [["NEURAL", 70], ["PHYSICAL", 350]]);
    assert.deepEqual(firstHit(filming), [["PHYSICAL", 350]]);
});
