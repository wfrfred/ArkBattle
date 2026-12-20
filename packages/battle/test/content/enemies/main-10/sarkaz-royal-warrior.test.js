// Contract: [Sarkaz Royal Warrior](../../../../../../docs/content/enemies/main-10/sarkaz-royal-warrior.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceUntil, near, target } from "../../../helpers/scenario.js";

test("a Royal Warrior applies attack-based Necrosis after the Arts hit even when blocked by a shield", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
        vitality: vitality(1000, { resistance: attribute(50) }),
        elemental: elemental(allyBursts),
    });
    const warrior = spawnEnemy(guard.state, "enemy_1229_darmy", "WALK");
    const shielded = install(warrior.state, guard.ref, blockOnce(), effectInitial).state;
    for (const [state, expected] of [[warrior.state, 120], [shielded, 0]]) {
        const hit = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 30);
        const [hp, ep] = hit.events.filter(e => e.type === "DAMAGE" || e.type === "ELEMENTAL_INJURY");
        assert.equal(hp.damageType, "ARTS");
        assert.equal(hp.amount, expected);
        assert.equal(ep.elementType, "NECROSIS");
        near(ep.amount, 240 * 0.37);
    }
});
