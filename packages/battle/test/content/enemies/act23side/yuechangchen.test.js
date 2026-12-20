// Contract: [Yuechangchen](../../../../../../docs/content/enemies/act23side/yuechangchen.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { isPresent } from "../../../../dist/core/unit/capability/presence/index.js";
import { reassign, ref as routeRef } from "../../../../dist/core/unit/capability/route/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const bus = state => spawnEnemy(state, "enemy_1302_ymtro_2", "WALK");
const slug = state => spawnEnemy(state, "enemy_1007_slime", "WALK", { destination: [0, 1] });

test("Yuechangchen needs four blocking slots and strikes only its blocker", () => {
    function encounter(capacity) {
        const ally = target(battle(), [1, 1], {
            side: { value: "ALLY" },
            blocker: { calculateOffset, capacity, rule: blocker.ground, restrictions: [] },
        });
        const carrier = bus(ally.state);
        return { ...carrier, ally: ally.ref };
    }
    const small = encounter(3);
    assert.equal(small.ref.get(advanceTo(small.state, 20)).blockable.relation, null);
    const large = encounter(4);
    const before = advanceTo(large.state, 18);
    assert.equal(large.ref.get(before).blockable.relation.blocker, large.ally);
    assert.equal(large.ally.get(before).vitality.health.hp, 10000);
    assert.equal(large.ally.get(advanceTo(before, 19)).vitality.health.hp, 9000);
});

test("four passengers return to the carrier tile center and continue their own routes", () => {
    const carrier = bus(battle());
    const riders = [];
    let state = carrier.state;
    for (let i = 0; i < 5; i++) {
        const rider = slug(state);
        state = rider.state;
        riders.push(rider.ref);
    }
    const loaded = advanceTo(state, 1);
    const aboard = riders.filter(ref => !isPresent(ref.get(loaded)));
    assert.equal(aboard.length, 4);
    const moved = update(loaded, carrier.ref, setPosition([3.25, 1]));
    const released = remove(moved, carrier.ref, { reason: "DEATH", killer: null });
    for (const ref of aboard) {
        assert.ok(isPresent(ref.get(released)));
        assert.deepEqual(ref.get(released).position, [3, 1]);
    }
    assert.ok(aboard[0].get(advanceTo(released, 20)).position[0] < 3);
});

test("a passenger route cannot make it appear and board a second carrier in transit", () => {
    const first = bus(battle());
    const rider = slug(first.state);
    const plan = {
        startPosition: [1, 1], destination: null,
        checkpoints: [
            { type: "WAIT", anchor: "ENTER", tick: 2, timer: null },
            { type: "APPEAR", position: [4, 1], offset: [0, 0] },
        ],
    };
    const routed = update(rider.state, rider.ref, reassign(routeRef(rider.ref.get(rider.state).route.main), plan));
    const second = bus(routed);
    const moved = update(second.state, second.ref, setPosition([4, 1]));
    const loaded = advanceTo(moved, 4);
    assert.equal(isPresent(rider.ref.get(loaded)), false);
    const otherGone = remove(loaded, second.ref, { reason: "SCRIPT" });
    assert.equal(isPresent(rider.ref.get(otherGone)), false);
    const released = remove(otherGone, first.ref, { reason: "SCRIPT" });
    assert.ok(isPresent(rider.ref.get(released)));
    assert.deepEqual(rider.ref.get(advanceTo(released, 5)).position, [4, 1]);
});
