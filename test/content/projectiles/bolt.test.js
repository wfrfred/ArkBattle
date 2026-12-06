// Contract: [projectile](../../../docs/architecture/projectile.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtureBattle, spawn } from "../../helpers/unit.js";
import { vitality } from "../../helpers/attribute.js";
import { Hooks } from "../../../dist/core/hook.js";
import { update } from "../../../dist/core/unit/index.js";
import { appear } from "../../../dist/core/unit/capability/presence/index.js";
import * as projectiles from "../../../dist/core/projectile/index.js";
import { advance } from "../../../dist/core/projectile/operations.js";
import { createBolt } from "../../../dist/content/common/projectiles/bolt.js";

test("a slowed bolt commits fractional time and the tracked destination before its tolerance hit", () => {
    const source = spawn(fixtureBattle(), {
        id: "source", hooks: Hooks.empty(),
        classification: { type: "ENEMY", rank: "NORMAL", side: "ENEMY", filterTags: [] },
    }, [0, 0]);
    const target = spawn(source.state, {
        id: "target", hooks: Hooks.empty(), vitality: vitality(1000), presence: {},
    }, [3, 0]);
    let identity;
    const impacts = [];
    const bolt = createBolt("probe", 30, (battle) => {
        impacts.push(identity.get(battle));
        return battle;
    });
    const launched = bolt(target.state, source.ref, target.ref, {});
    identity = projectiles.ref(projectiles.all(launched).find(() => true));
    const initial = identity.get(launched);
    const slowed = projectiles.setMoveContribution(launched, identity, { id: "slow", group: null, value: 0.5 });
    const flying = advance({ ...slowed, tick: 1 }, [identity]);
    const before = identity.get(flying);
    assert.deepEqual(before.position, [0.5, 0]);
    assert.equal(before.state.elapsedTicks, 0.5);
    assert.deepEqual(before.state.destination, [3, 0]);
    assert.deepEqual(impacts, []);

    const moved = update(flying, target.ref, appear([1.05, 0]));
    const after = advance({ ...moved, tick: 2 }, [identity]);
    assert.equal(identity.get(after), undefined);
    assert.equal(impacts.length, 1);
    assert.deepEqual(impacts[0].position, [1.05, 0]);
    assert.deepEqual(impacts[0].state.destination, [1.05, 0]);
    assert.equal(impacts[0].state.elapsedTicks, 1);
    assert.equal(impacts[0].state.hitAttempted, true);
    assert.equal(impacts[0].lifecycle, "ENDING");
    assert.deepEqual(initial.position, [0, 0]);
    assert.equal(initial.state.elapsedTicks, 0);
    assert.deepEqual(before.position, [0.5, 0]);
    assert.deepEqual(before.state.destination, [3, 0]);
    assert.equal(before.state.elapsedTicks, 0.5);
    assert.equal(before.state.hitAttempted, false);
});
