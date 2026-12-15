// Contract: [projectile](../../../../../docs/architecture/projectile.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { spawn } from "../../helpers/unit.js";
import { battle } from "../../helpers/battle.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import { vitality } from "../../helpers/attribute.js";
import { Hooks } from "../../../dist/core/hook.js";
import { update } from "../../../dist/core/unit/index.js";
import { appear } from "../../../dist/core/unit/capability/presence/index.js";
import * as projectiles from "../../../dist/core/projectile/index.js";
import { advance } from "../../../dist/core/projectile/operations.js";
import * as singleTarget from "../../../dist/content/common/projectiles/single-target.js";

function setup() {
    const source = spawn(battle([], { rows: 1, columns: 32, siteCondition: normalSite, rngState: 0 }), {
        id: "source", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
    }, [0, 0]);
    const target = spawn(source.state, {
        id: "target", hooks: Hooks.empty(), vitality: vitality(1000), presence: {},
    }, [3, 0]);
    return { source, target };
}

test("a slowed single-target projectile moves at scaled speed and aligns to a reached target", () => {
    const { source, target } = setup();
    let identity;
    const impacts = [];
    const launch = singleTarget.create({ id: "probe", speedPerSecond: 30, lifetimeTicks: 300 }, (battle) => {
        impacts.push(identity.get(battle));
        return battle;
    });
    const launched = launch(target.state, source.ref, target.ref, {});
    identity = projectiles.ref(projectiles.all(launched).find(() => true));
    const slowed = projectiles.setMoveContribution(launched, identity, { id: "slow", group: null, value: 0.5 });
    const flying = advance({ ...slowed, tick: 1 }, [identity]);
    const before = identity.get(flying);
    assert.deepEqual(before.position, [0.5, 0]);
    assert.deepEqual(impacts, []);

    const moved = update(flying, target.ref, appear([1.05, 0]));
    const after = advance({ ...moved, tick: 2 }, [identity]);
    assert.equal(identity.get(after), undefined);
    assert.equal(impacts.length, 1);
    assert.deepEqual(impacts[0].position, [1.05, 0]);
});


test("configured lifetime uses scaled time, expires before movement, and skips impact on elimination", () => {
    const { source, target } = setup();
    let identity;
    const impacts = [];
    const launch = singleTarget.create({ id: "probe", speedPerSecond: 30, lifetimeTicks: 1 }, (battle, _source, recipient) => {
        impacts.push({ position: identity.get(battle).position, recipient });
        return battle;
    });
    const launched = launch(target.state, source.ref, target.ref, {});
    const projectile = projectiles.all(launched).find(() => true);
    identity = projectiles.ref(projectile);
    const eliminated = projectiles.remove(launched, identity, "ELIMINATED");
    assert.equal(identity.get(eliminated), undefined);
    assert.deepEqual(impacts, []);

    const slowed = projectiles.setMoveContribution(launched, identity, { id: "slow", group: null, value: 0.5 });
    const flying = advance({ ...slowed, tick: 1 }, [identity]);
    assert.deepEqual(impacts, []);
    const moved = update(flying, target.ref, appear([0.95, 0]));
    const after = advance({ ...moved, tick: 2 }, [identity]);
    assert.equal(identity.get(after), undefined);
    assert.deepEqual(impacts, [{ position: [0.5, 0], recipient: target.ref }]);
});

test("timed tracking spends scaled movement time across the warmup boundary", () => {
    const { source, target } = setup();
    let arrival;
    const launch = singleTarget.create({ id: "timed", warmupTicks: 1.25, flightTicks: 0.75 }, state => {
        arrival = state.tick;
        return state;
    });
    let state = launch(target.state, source.ref, target.ref, {});
    const shot = projectiles.ref(projectiles.all(state).find(() => true));
    state = projectiles.setMoveContribution(state, shot, { id: "slow", group: null, value: 0.5 });
    for (const [tick, x] of [[1, 0], [2, 0], [3, 1]]) {
        state = advance({ ...state, tick }, [shot]);
        assert.deepEqual(shot.get(state).position, [x, 0]);
    }
    advance({ ...state, tick: 4 }, [shot]);
    assert.equal(arrival, 4);
});
