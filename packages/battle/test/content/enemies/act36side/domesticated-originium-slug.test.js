// Contract: [Domesticated Originium Slug](../../../../../../docs/content/enemies/act36side/domesticated-originium-slug.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { isBlockFree } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target, near } from "../../../helpers/scenario.js";

test("StartRun frees a half-health slug, skips waiting and retains the speed boost after three seconds", () => {
    const slug = spawnEnemy(battle(), "enemy_10001_trslim", "WALK");
    const main = slug.ref.get(slug.state).route.main;
    const waiting = update(slug.state, slug.ref, reassign(main.ref, {
        ...main.plan,
        checkpoints: [
            { type: "WAIT", anchor: "BATTLE", tick: 900, timer: null },
            { type: "MOVE", position: [4, 1], offset: [0, 0], randomizeOffset: false },
            { type: "DISAPPEAR" },
            { type: "APPEAR", position: [5, 1], offset: [0, 0] },
        ],
    }));
    const guard = target(waiting, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const held = acquire(guard.state, guard.ref, slug.ref);
    const hurt = deal(held, createRequest({
        source: guard.ref, target: slug.ref, attackHit: null, applyWay: "MELEE",
        parameters: { type: "TRUE", attack: { power: 2250 } },
    })).state;
    const start = advanceTo(hurt, 1);
    assert.ok(slug.ref.get(start).blockable.relation);
    assert.equal(isBlockFree(start, slug.ref), false);
    assert.equal(slug.ref.get(start).route.main.current.type, "WAIT");
    const running = advanceTo(start, 31);
    assert.equal(slug.ref.get(running).blockable.relation, null);
    assert.equal(isBlockFree(running, slug.ref), true);
    assert.deepEqual(slug.ref.get(running).route.main.plan.checkpoints.map(cp => cp.type),
        ["MOVE", "DISAPPEAR", "APPEAR"]);
    const later = advanceTo(running, 121);
    assert.equal(isBlockFree(later, slug.ref), false);
    const self = slug.ref.get(later);
    near(resolve(self.definition.locomotion.speed, self.locomotion.speed, later, self) * 30, 1.5);
});
