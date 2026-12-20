// Contract: [Crownslayer](../../../../../../docs/content/enemies/initial/crownslayer.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../dist/core/battle/battlefield.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { advanceActions } from "../../../../dist/core/battle/step.js";
import { get as getTile } from "../../../../dist/core/battlefield/map/map.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { isBlockFree, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function move(position, offset = [0, 0]) {
    return { type: "MOVE", position, offset, randomizeOffset: false };
}

function defender(state, position) {
    return target(state, position, {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
}

function encounter(checkpoints, tick = 450) {
    const enemy = spawnEnemy(battle(), "enemy_1502_crowns", "WALK", { destination: null });
    const ready = advanceTo(enemy.state, tick);
    const main = enemy.ref.get(ready).route.main;
    const routed = update(ready, enemy.ref, reassign(main.ref, {
        ...main.plan, checkpoints, destination: { type: "MOVE", position: [6, 1] },
    }));
    const guard = defender(routed, [1, 1]);
    return { state: acquire(guard.state, guard.ref, enemy.ref), ref: enemy.ref, guard: guard.ref };
}

test("Crownslayer blinks around a turn once the initial cooldown expires during combat", () => {
    const { state, ref } = encounter([move([1, 2]), move([5, 2])], 0);
    const held = advanceTo(state, 450);
    assert.ok(ref.get(held).blockable.relation);
    const blink = advanceActions(held);
    assert.equal(ref.get(blink).blockable.relation, null);
    assert.deepEqual(ref.get(blink).position, [1.5, 2]);
    assert.ok(ref.get(advanceTo(held, 460)).position[0] > 1.5);
});

test("silence leaves the blocker attack available and blink need not wait for its next cycle", () => {
    const { state, ref, guard } = encounter([]);
    const muted = install(state, ref, silence, { ...effectInitial, expiration: duration(40) }).state;
    const hit = advanceTo(muted, 485);
    assert.equal(guard.get(hit).vitality.health.hp, 9600);
    assert.ok(ref.get(hit).blockable.relation);
    assert.equal(ref.get(advanceTo(hit, 490)).blockable.relation, null);
});

test("a second defender holds Crownslayer until blink recharges", () => {
    const { state, ref } = encounter([]);
    const next = defender(state, [4, 1]);
    const held = advanceTo(next.state, 900);
    assert.equal(ref.get(held).blockable.relation?.blocker, next.ref);
    assert.equal(ref.get(advanceTo(held, 901)).blockable.relation, null);
});

test("blink stops for a wait and loses block protection before the wait ends", () => {
    const { state, ref } = encounter([move([2, 1]), { type: "WAIT", anchor: "ENTER", tick: 60, timer: null }]);
    const protectedState = advanceTo(state, 480);
    assert.equal(isBlockFree(protectedState, ref), true);
    const waiting = advanceTo(protectedState, 481);
    assert.equal(isBlockFree(waiting, ref), false);
    assert.deepEqual(ref.get(waiting).position, [2, 1]);
    assert.ok(ref.get(advanceTo(waiting, 520)).position[0] > 2);
});

test("blink reaches the tunnel entrance without skipping disappearance", () => {
    const { state, ref } = encounter([
        move([2, 1]), { type: "DISAPPEAR" }, { type: "WAIT", anchor: "ENTER", tick: 60, timer: null },
        { type: "APPEAR", position: [5, 1], offset: [0, 0] },
    ]);
    const tunnel = advanceTo(state, 451);
    assert.deepEqual(ref.get(tunnel).position, [2, 1]);
    assert.equal(ref.get(tunnel).presence.present, false);
});

test("a blocked landing tile preserves the engagement and the blink opportunity", () => {
    const { state, ref } = encounter([move([2, 1], [0, 1])]);
    const tile = getTile(state.battlefield.map, [2, 2]).state;
    const closed = updateTile(state, [2, 2], { ...tile, passability: "NONE" });
    const held = advanceTo(closed, 481);
    assert.ok(ref.get(held).blockable.relation);
    const opened = updateTile(held, [2, 2], tile);
    assert.equal(ref.get(advanceTo(opened, 482)).blockable.relation, null);
});
