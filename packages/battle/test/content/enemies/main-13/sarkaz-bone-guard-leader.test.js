// Contract: [Sarkaz Bone Guard Leader](../../../../../../docs/content/enemies/main-13/sarkaz-bone-guard-leader.md).
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("the bone guard slows the actual attacker once and leaves two amber units on death", () => {
    const guard = spawnEnemy(battle(), "enemy_1363_spnshd_2", "WALK", { destination: null });
    const attacker = target(guard.state, [3, 1], {
        side: { value: "ALLY" },
        action: {
            speed: attribute(100),
            interval: attribute(1),
            definitions: [],
            engagementAttack: null,
        },
    });
    const strike = (state) =>
        deal(
            state,
            createRequest({
                source: attacker.ref,
                target: guard.ref,
                attackHit: "HIT",
                applyWay: "RANGED",
                parameters: { type: "PHYSICAL", attack: { power: 2000 } },
            }),
        ).state;
    const twice = strike(advanceTo(strike(attacker.state), 60));
    assert.equal(resolveSpeed(attacker.ref.get(twice)), 60);
    const ended = remove(twice, guard.ref, { reason: "DEATH", killer: null });
    assert.deepEqual(
        ended.schedule.waiting.wave.map((child) => child.get(ended).definition.id),
        ["enemy_1367_dseed", "enemy_1367_dseed"],
    );
    assert.equal(resolveSpeed(attacker.ref.get(ended)), 60);
    assert.equal(resolveSpeed(attacker.ref.get(advanceTo(ended, 151))), 100);
});
