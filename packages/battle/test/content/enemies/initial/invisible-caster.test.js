// Contract: [Invisible Caster](../../../../../../docs/content/enemies/initial/invisible-caster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../dist/core/battle/index.js";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("the Invisible Caster stays hidden when shooting and recovers three seconds after the last block", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1023_jmage", level: 0, overwrittenData: null,
    });
    const ally = target(battle(), [2.5, 1], {
        side: { value: "ALLY" },
        vitality: vitality(1000, { resistance: attribute(20) }),
    });
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const caster = spawn(ally.state, definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const visible = state => damage(ally.ref.get(state))(state)(caster.ref.get(state));
    const guard = {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    };

    const hit = advanceTo(caster.state, 30);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 720);
    assert.equal(visible(hit), false);
    const first = target(hit, caster.ref.get(hit).position, guard);
    const blocked = step(first.state, []);
    assert.equal(visible(blocked), true);

    const released = remove(blocked, first.ref, { reason: "RETREAT" });
    const waiting = advanceTo(released, released.tick + 45);
    const second = target(waiting, caster.ref.get(waiting).position, guard);
    const lastRelease = remove(step(second.state, []), second.ref, { reason: "RETREAT" });
    const beforeRecovery = advanceTo(lastRelease, lastRelease.tick + 90);
    assert.equal(visible(beforeRecovery), true);
    assert.equal(visible(step(beforeRecovery, [])), false);
});
