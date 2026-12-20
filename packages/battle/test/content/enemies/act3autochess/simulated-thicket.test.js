// Contract: [Simulated Thicket](../../../../../../docs/content/enemies/act3autochess/simulated-thicket.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { healing } from "../../../../dist/core/battle/targeting/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { hasExecution } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Thicket spends the first hit on output even through a shield and keeps independent marks", () => {
    const ally = target(battle(), [5, 1], { side: { value: "ALLY" } });
    const shield = install(ally.state, ally.ref, blockOnce(), effectInitial);
    const first = spawnEnemy(shield.state, "enemy_9040_accrit", "WALK", { destination: null });
    const second = spawnEnemy(first.state, "enemy_9040_accrit", "WALK", { destination: null });
    const hit = (state, source) => deal(state, createRequest({
        source, target: ally.ref, applyWay: "MELEE", attackHit: "HIT",
        parameters: { type: "PHYSICAL", attack: { power: 100 } },
    })).state;
    const spent = hit(hit(second.state, first.ref), first.ref);
    assert.equal(ally.ref.get(spent).vitality.health.hp, 9900);
    const doubled = hit(spent, second.ref);
    assert.equal(ally.ref.get(doubled).vitality.health.hp, 9700);
    function healable(state) {
        const unit = ally.ref.get(state);
        return healing(unit)(state)(unit);
    }
    assert.equal(healable(advanceTo(doubled, 149)), false);
    const expired = advanceTo(doubled, 151);
    assert.equal(healable(expired), true);
    assert.equal(ally.ref.get(hit(expired, first.ref)).vitality.health.hp, 9600);
});

test("Critical needs an unmarked blocker and silence only blocks the skill", () => {
    const enemy = spawnEnemy(battle(), "enemy_9040_accrit", "WALK", { destination: null });
    const near = target(enemy.state, [1.2, 1], { side: { value: "ALLY" } });
    const idle = advanceTo(near.state, 2);
    assert.equal(hasExecution(idle, enemy.ref, null), false);
    const guard = target(idle, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    assert.equal(hasExecution(advanceTo(guard.state, 5), enemy.ref, "Critical"), true);
    const muted = install(guard.state, enemy.ref, silence, effectInitial);
    const normal = advanceTo(muted.state, 50);
    assert.equal(hasExecution(normal, enemy.ref, "normal-attack"), true);
    assert.equal(guard.ref.get(normal).vitality.health.hp, 7600);
});
