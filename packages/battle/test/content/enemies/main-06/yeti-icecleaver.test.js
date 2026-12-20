// Contract: [雪怪小队破冰者](../../../../../../docs/content/enemies/main-06/yeti-icecleaver.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { frozenForAlly } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Icecleaver triples attack before defense when its blocker freezes during windup", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        vitality: vitality(10000, { defense: attribute(100) }),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const enemy = spawnEnemy(guard.state, "enemy_1069_icebrk_2", "WALK");
    const windup = advanceTo(enemy.state, 15);
    const frozen = install(windup, guard.ref, frozenForAlly, effectInitial).state;
    assert.equal(guard.ref.get(advanceTo(windup, 40)).vitality.health.hp, 9000);
    assert.equal(guard.ref.get(advanceTo(frozen, 40)).vitality.health.hp, 6800);
});
