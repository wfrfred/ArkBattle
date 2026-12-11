// Contract: [blocking](../../docs/architecture/blocking.md).
import { compose } from "../../dist/core/unit/index.js";
import { Hooks } from "../../dist/core/hook.js";
import test from "node:test";
import assert from "node:assert/strict";
import { battle, get } from "../helpers/battle.js";
import * as units from "../../dist/core/unit/index.js";
import { step } from "../../dist/core/battle/index.js";
import * as unit from "../../dist/core/unit/operations.js";
import * as blocking from "../../dist/core/battle/blocking/index.js";
import { blockable, blocker as blockerCapability, sides } from "../../dist/core/unit/capability/blocking/index.js";
import * as layer from "../../dist/core/unit/capability/layer/index.js";
import { updateTile } from "../../dist/core/battle/battlefield.js";
import * as maps from "../../dist/core/battlefield/map/map.js";
import { within } from "../../dist/core/battlefield/spatial/query.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import { advanceMovement } from "../../dist/core/battle/step.js";
import { fromTiles } from "../../dist/core/geometry/range.js";
import { Vec2 } from "../../dist/core/common/vector.js";
import { create as createModifier } from "../../dist/core/common/modifier.js";
import * as rng from "../../dist/core/common/rng.js";
import * as battleRng from "../../dist/core/battle/rng.js";

const blocker = {
    id: "guard",
    hooks: Hooks.empty(),
    blocker: { calculateOffset: blocking.calculateOffset, capacity: 3, rule: blockerCapability.ground, restrictions: [] },
};
const enemy = {
    id: "enemy",
    presence: {},
    hooks: Hooks.empty(),
    blockable: { volume: 1, restrictions: [] },
    layer: { type: "GROUND" },
    side: { value: "ENEMY" },
};

test("blocked unit queries replay resolved targets in relation order for the supplied battle version", () => {
    let state = battle([
        { definition: blocker, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        ...[0.1, 0.2, 0.3].map(offset => ({ definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2 + offset, 1] })),
    ]);
    const owner = units.ref(get(state, 0));
    const targets = [3, 1, 2].map(id => units.ref(get(state, id)));
    const empty = blocking.blockedUnits(state, owner);
    for (const target of targets) state = blocking.acquire(state, owner, target);
    assert.deepEqual(empty.toArray(), []);
    assert.deepEqual(blocking.blocked(state, owner), targets);
    const snapshot = state;
    const expected = targets.map(target => get(snapshot, target.id));
    const query = blocking.blockedUnits(snapshot, owner);
    assert.deepEqual(query.take(1).toArray(), [expected[0]]);
    assert.deepEqual(query.toArray(), expected);

    state = unit.update(state, targets[1], blockable.setVolumeContribution({
        id: "same-volume", group: null, value: 0,
    }));
    state = blocking.release(state, blocking.relations(state, targets[0]));
    state = blocking.acquire(state, owner, targets[0]);
    assert.deepEqual(query.toArray(), expected);
    assert.deepEqual(blocking.blockedUnits(state, owner).toArray(),
        [targets[1], targets[2], targets[0]].map(target => target.get(state)));

    state = unit.remove(state, owner, { reason: "SCRIPT" });
    assert.deepEqual(blocking.blockedUnits(state, owner).toArray(), []);
});

test("HOOK-03: a relation fixes both sides' priority order before notifying either side and reads replacements live", () => {
    const calls = [];
    let state = battle([
        { definition: { ...blocker, blocker: { ...blocker.blocker, capacity: 1 } }, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: {
            ...enemy,
            hooks: Hooks.empty().set(blockable.acquired, {
                id: "existing", priority: 0,
                invoke: () => assert.fail("the replaced registration cannot run"),
            }).set(blockable.acquired, {
                id: "target-priority",
                priority: 10,
                invoke(current) { calls.push("target-priority"); return { state: current, value: undefined }; },
            }),
        }, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = unit.update(state, owner, units.setHook(blockerCapability.acquired, {
        id: "change-target-hooks",
        priority: -10,
        accepts: (_current, { relation }) => relation.blocked === target,
        invoke(current) {
            calls.push("blocker");
            current = unit.update(current, owner, blockerCapability.setCapacityContribution({
                id: "additional-capacity", group: null,
                value: [{ type: "ADD", value: 2 }],
            }));
            const entrant = units.initialize(current, { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.25, 1] });
            current = units.add(entrant.state, entrant.value);
            return {
                state: unit.update(current, target, compose(
                    units.setHook(blockable.acquired, {
                        id: "existing",
                        priority: 100,
                        invoke(next) { calls.push("replacement"); return { state: next, value: undefined }; },
                    }),
                    units.setHook(blockable.acquired, {
                        id: "late",
                        priority: 1000,
                        invoke(next) { calls.push("late"); return { state: next, value: undefined }; },
                    }),
                )),
                value: undefined,
            };
        },
    }));
    state = unit.update(state, owner, units.setHook(blockerCapability.acquired, {
        id: "blocker-priority", priority: 0,
        accepts: (_current, { relation }) => relation.blocked === target,
        invoke(current) { calls.push("blocker-priority"); return { state: current, value: undefined }; },
    }));
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [target.id, get(state, 2).ref.id]);
    assert.equal(blocking.blockerOf(state, units.ref(get(state, 3))), undefined);
    assert.deepEqual(calls, ["blocker-priority", "blocker", "target-priority", "replacement"]);
});

test("search and maintenance use effective pair restrictions, volume, layers and ground tile eligibility", () => {
    let state = battle([
        {
            definition: {
                ...blocker,
                occupancy: { slot: "OCCUPANT" },
                blocker: { calculateOffset: blocking.calculateOffset, capacity: 2, rule: blockerCapability.ground, restrictions: [{ id: "opposing-side", group: null, value: sides("ENEMY") }] },
            }, hooks: Hooks.empty(),
            position: [2, 1],
            initial: { occupancy: { tile: [2, 0], direction: null } },
        },
        { definition: { ...enemy, side: { value: "ALLY" } }, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: { ...enemy, layer: { type: "AIR" } }, hooks: Hooks.empty(), initial: {}, position: [2.15, 1] },
        { definition: { ...enemy, blockable: { volume: 2, restrictions: [] } }, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
        {
            definition: {
                ...enemy,
                blockable: {
                    volume: 1,
                    restrictions: [{ id: "cannot-be-held", group: null, value: { allows: () => false } }],
                },
            }, hooks: Hooks.empty(), initial: {},
            position: [2.3, 1],
        },
    ]);
    const owner = units.ref(get(state, 0));
    state = blocking.search(state, owner);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [3],
    );
    assert.equal(blocking.usedCapacity(state, owner), 2);
    state = unit.update(state, units.ref(get(state, 3)), blockable.setVolumeContribution({
        id: "larger-target", group: null, value: 1,
    }));
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner), []);
    state = unit.update(
        state,
        units.ref(get(state, 4)),
        blockable.removeRestriction("cannot-be-held"),
    );
    state = blocking.search(state, owner);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [4],
    );

    const bodyTile = maps.get(state.battlefield.map, [2, 1]);
    state = updateTile(state, [2, 1], { ...bodyTile.state, allowsBlocking: false });
    assert.equal(blocking.blockerOf(state, units.ref(get(state, 4))).id, owner.id);
    const rootTile = maps.get(state.battlefield.map, [2, 0]);
    state = updateTile(state, [2, 0], { ...rootTile.state, allowsBlocking: false });
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner), []);
    state = unit.update(state, owner, blockerCapability.setRule(blockerCapability.air));
    state = blocking.search(state, owner);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [2],
    );
    const target = units.ref(get(state, 2));
    state = unit.update(state, target, blockable.setRestriction({
        id: "first-tick-only", group: null, value: { allows: (current) => current.tick === 0 },
    }));
    state = step(step(state, []), []);
    assert.deepEqual(blocking.blocked(state, owner), []);

    state = unit.update(state, target, blockable.removeRestriction("first-tick-only"));
    state = blocking.search(state, owner);
    assert.equal(blocking.blockerOf(state, target).id, owner.id);
    state = unit.update(state, target, blockable.setRestriction({
        id: "cannot-be-held", group: null, value: { allows: () => false },
    }));
    assert.equal(blocking.blockerOf(state, target), undefined);

    state = unit.update(state, target, blockable.removeRestriction("cannot-be-held"));
    state = unit.update(state, owner, blockerCapability.setRule({
        ...blockerCapability.air, layers: ["GROUND", "AIR"],
    }));
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [2, 4]);
});

test("radius contributions expand acquisition without releasing distant relations when removed", () => {
    let state = battle([
        { definition: blocker, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.6, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.9, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const distant = units.ref(get(state, 2));

    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [1]);
    state = unit.update(state, owner, blockerCapability.setRadiusContribution({
        id: "reach", group: null, value: createModifier({ addition: 0.3 }),
    }));
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [1, 2]);

    state = unit.update(state, owner, blockerCapability.removeRadiusContribution("reach"));
    state = blocking.maintainAll(state);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [1, 2]);
    state = blocking.release(state, blocking.relations(state, distant));
    state = blocking.search(state, owner);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [1]);
});

test("capacity shrink releases the newest relation and observes callback changes before continuing", () => {
    let state = battle([
        { definition: blocker, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        ...[0.1, 0.2, 0.3].map((offset) => ({ definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2 + offset, 1] })),
    ]);
    const owner = units.ref(get(state, 0));
    for (const id of [1, 2, 3]) {
        state = blocking.acquire(state, owner, units.ref(get(state, id)));
    }
    const released = [];
    state = unit.update(state, owner, compose(units.setHook(blockerCapability.released, {
            id: "restore-one-slot", priority: 0,
            invoke: (current, { relation }) => {
                released.push(relation.blocked.id);
                assert.equal(blocking.usedCapacity(current, owner), 2);
                assert.equal(
                    blockerCapability.resolveCapacity(
                        get(current, 0).definition.blocker,
                        get(current, 0).blocker,
                    ),
                    1,
                );
                return {
                    state: unit.update(current, owner, blockerCapability.setCapacityContribution({
                            id: "capacity-change", group: null,
                            value: [{ type: "ADD", value: -1 }],
                        })),
                    value: undefined,
                };
            },
        }), blockerCapability.setCapacityContribution({
            id: "capacity-change", group: null,
            value: [{ type: "ADD", value: -2 }],
        })));
    assert.deepEqual(released, [3]);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [1, 2],
    );
    state = unit.update(state, owner, compose(
        units.removeHook(blockerCapability.released, "restore-one-slot"),
        blockerCapability.setCapacityContribution({ id: "capacity-change", group: null, value: [{ type: "ZERO" }] }),
    ));
    assert.deepEqual(blocking.blocked(state, owner), []);
    assert.equal(blockerCapability.resolveCapacity(get(state, 0).definition.blocker, get(state, 0).blocker), 0);
});

test("blocking rule settlement releases current relations acquired by earlier settlements", () => {
    let state = battle([
        { definition: {
            ...blocker,
            blocker: { ...blocker.blocker, rule: { ...blockerCapability.ground, radius: 1 } },
        }, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: { ...enemy, side: { value: "NEUTRAL" } }, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: { ...enemy, layer: { type: "AIR" } }, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const first = units.ref(get(state, 1));
    const next = units.ref(get(state, 2));
    state = blocking.acquire(state, owner, first);
    const released = [];
    state = unit.update(state, owner, units.setHook(blockerCapability.released, {
        id: "acquire-next", priority: 0,
        invoke(current, { relation }) {
            released.push(relation.blocked.id);
            return {
                state: relation.blocked === first
                    ? blocking.acquire(current, owner, next)
                    : current,
                value: undefined,
            };
        },
    }));

    state = unit.update(state, owner, compose(
        blockerCapability.setRestriction({ id: "opposing-side", group: null, value: sides("ENEMY") }),
        blockerCapability.setRule({ ...blockerCapability.air, radius: 1 }),
    ));

    assert.deepEqual(released, [first.id, next.id]);
    assert.deepEqual(blocking.blocked(state, owner), []);
    assert.equal(blocking.blockerOf(state, next), undefined);
});

test("layer contributions publish without releasing relations; explicit release detaches the batch before hooks", () => {
    let removalObserved = false;
    let state = battle([
        { definition: { ...blocker, layer: { type: "GROUND" } }, hooks: Hooks.empty().set(units.removing, {
            id: "observe-departure", priority: 0,
            invoke(current, departure) {
                removalObserved = true;
                assert.equal(departure.unit.blocker.relations.length, 2);
                assert.deepEqual(blocking.blocked(current, units.ref(departure.unit)), []);
                return { state: current, value: undefined };
            },
        }), initial: {}, position: [2, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const targets = [1, 2].map((id) => units.ref(get(state, id)));
    for (const target of targets) state = blocking.acquire(state, owner, target);
    const original = blocking.relations(state, owner);
    assert.equal(original[0], get(state, 0).blocker.relations[0]);
    assert.equal(get(state, original[0].blocked.id).blockable.relation, original[0]);
    assert.equal(blocking.relations(state, original[0].blocked)[0], original[0]);
    let notifications = 0;
    state = unit.update(state, owner, units.setHook(blockerCapability.released, {
            id: "reacquire", priority: 0,
            invoke: (current, { relation }) => {
                notifications++;
                if (notifications <= original.length) {
                    assert.equal(relation, original[notifications - 1]);
                }
                if (notifications === 1) {
                    assert.equal(layer.resolveType(get(current, 0)), "AIR");
                    assert.equal(get(current, 0).blocker.rule, blockerCapability.ground);
                    assert.deepEqual(blocking.blocked(current, owner), []);
                    assert.ok(
                        targets.every(
                            (target) => blocking.blockerOf(current, target) === undefined,
                        ),
                    );
                    for (const target of targets)
                        current = blocking.acquire(current, owner, target);
                }
                return { state: current, value: undefined };
            },
        }));
    state = unit.update(state, owner, layer.setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" }));
    assert.equal(layer.resolveType(get(state, 0)), "AIR");
    assert.deepEqual(blocking.relations(state, owner), original);
    assert.equal(notifications, 0);
    state = unit.update(state, owner, layer.removeContribution("test/layer"));
    assert.equal(layer.resolveType(get(state, 0)), "GROUND");
    assert.deepEqual(blocking.relations(state, owner), original);
    assert.equal(notifications, 0);
    state = unit.update(state, owner, layer.setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" }));
    state = blockerCapability.releaseAll(state, owner);
    assert.equal(notifications, 2);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [1, 2],
    );
    assert.notEqual(blocking.relations(state, owner)[0], original[0]);
    state = blocking.release(state, original);
    assert.deepEqual(
        blocking.blocked(state, owner).map(({ id }) => id),
        [1, 2],
    );
    assert.equal(notifications, 2);

    state = unit.update(state, owner, layer.setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" }));
    assert.equal(notifications, 2);
    assert.deepEqual(blocking.blocked(state, owner).map(({ id }) => id), [1, 2]);
    state = blockerCapability.releaseAll(state, owner);
    assert.equal(notifications, 4);
    assert.deepEqual(blocking.blocked(state, owner), []);
    state = blocking.search(state, owner);

    let removedNotifications = 0;
    state = unit.update(state, owner, units.setHook(blockerCapability.released, {
            id: "reacquire", priority: 0,
            invoke: (current) => {
                removedNotifications++;
                assert.equal(get(current, owner.id).lifecycle, "ENDING");
                assert.deepEqual(blocking.blocked(current, owner), []);
                assert.ok(
                    targets.every((target) => blocking.blockerOf(current, target) === undefined),
                );
                return { state: current, value: undefined };
            },
        }));
    state = unit.remove(state, owner, { reason: "SCRIPT" });
    assert.equal(removedNotifications, 2);
    assert.equal(removalObserved, true);
    assert.ok(targets.every((target) => blocking.blockerOf(state, target) === undefined));
});

test("block offsets survive relation release while active departure and spatial overrides cancel them", () => {
    let state = battle([
        { definition: { ...blocker, presence: {} }, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.3, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = blocking.acquire(state, owner, target);
    assert.deepEqual(get(state, 1).blockable.offset.to, [2.5, 1]);

    const departing = units.ref(get(state, 2));
    state = blocking.acquire(state, owner, departing);
    const separated = get(state, 2).blockable.offset.to;
    assert.deepEqual(get(state, 1).position, [2.2, 1]);
    assert.deepEqual(get(state, 2).position, [2.3, 1]);
    assert.notDeepEqual(separated, get(state, 1).blockable.offset.to);
    assert.ok(Math.abs(Vec2.distanceSquared(separated, get(state, 0).position) - 0.25) < 1e-12);
    state = unit.update(state, departing, layer.setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" }));
    assert.equal(layer.resolveType(get(state, 2)), "AIR");
    assert.equal(blocking.blockerOf(state, departing), owner);
    assert.equal(get(state, 2).blockable.offset.to, separated);
    state = blockable.release(state, departing);
    assert.equal(blocking.blockerOf(state, departing), undefined);
    assert.equal(get(state, 2).blockable.offset, null);

    state = advanceMovement({ ...state, tick: 3 });
    assert.ok(Math.abs(get(state, 1).position[0] - 2.35) < 1e-12);
    state = blocking.release(state, blocking.relations(state, target));
    assert.notEqual(get(state, 1).blockable.offset, null);
    state = advanceMovement({ ...state, tick: 6 });
    assert.deepEqual(get(state, 1).position, [2.5, 1]);
    assert.equal(get(state, 1).blockable.offset, null);

    state = unit.update(state, departing, layer.removeContribution("test/layer"));
    state = blocking.acquire(state, owner, departing);
    assert.notEqual(get(state, 2).blockable.offset, null);
    const independentPlan = get(state, 2).blockable.offset;
    state = unit.update(state, owner, presence.disappear());
    assert.equal(blocking.blockerOf(state, departing), undefined);
    assert.deepEqual(get(state, 2).blockable.offset, independentPlan);
    state = advanceMovement({ ...state, tick: 9 });
    assert.notDeepEqual(get(state, 2).position, independentPlan.from);
    state = unit.update(state, departing, presence.disappear());
    assert.equal(get(state, 2).blockable.offset, null);
    state = unit.update(state, owner, presence.appear([2, 1]));
    state = unit.update(state, departing, presence.appear([2.3, 1]));
    state = blocking.acquire(state, owner, departing);
    let observed = false;
    state = unit.update(state, departing, units.setHook(blockable.released, {
            id: "observe-space-override", priority: 0,
            invoke(current) {
                observed = true;
                assert.deepEqual(get(current, 2).position, [5, 1]);
                assert.equal(get(current, 2).presence.present, true);
                assert.equal(get(current, 2).blockable.offset, null);
                assert.equal(blocking.blockerOf(current, departing), undefined);
                assert.deepEqual(blocking.blocked(current, owner), []);
                return { state: current, value: undefined };
            },
        }));
    state = unit.update(state, departing, presence.appear([5, 1]));
    assert.equal(observed, true);
});

test("writing a blocked unit's position is visible immediately and the original offset resumes", () => {
    let state = battle([
        { definition: blocker, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.25, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = blocking.acquire(state, owner, target);
    state = advanceMovement({ ...state, tick: 2 });
    const { relation, offset } = target.get(state).blockable;
    assert.ok(offset);

    const destination = [5, 1];
    const range = fromTiles([[0, 0]], "RIGHT");
    const relocated = units.update(state, target, units.setPosition(destination));
    assert.deepEqual(target.get(relocated).position, destination);
    assert.deepEqual(within(relocated.battlefield, range, destination), [target]);
    assert.deepEqual(within(state.battlefield, range, destination), []);
    assert.equal(target.get(relocated).blockable.relation, relation);
    assert.equal(target.get(relocated).blockable.offset, offset);
    assert.equal(blocking.blockerOf(relocated, target), owner);

    const advanced = advanceMovement({ ...relocated, tick: 3 });
    assert.deepEqual(target.get(advanced).position, [2.375, 1]);
    assert.equal(target.get(advanced).blockable.offset, offset);
});

test("a blocker-defined offset determines the destination reached by Movement", () => {
    let state = battle([
        {
            definition: {
                ...blocker,
                blocker: {
                    ...blocker.blocker,
                    calculateOffset(current, owner, target) {
                        const draw = battleRng.next(current);
                        const to = [owner.position[0] + draw.value * 0.2, owner.position[1]];
                        return {
                            state: draw.state,
                            value: {
                                from: target.position,
                                to,
                                startTick: current.tick,
                            },
                        };
                    },
                },
            }, hooks: Hooks.empty(), initial: {}, position: [2, 1],
        },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.25, 1] },
    ]);
    const draw = rng.next(state.execution.rngState);
    const to = 2 + draw.value * 0.2;
    state = blocking.acquire(state, units.ref(get(state, 0)), units.ref(get(state, 1)));
    assert.deepEqual(get(state, 1).position, [2.25, 1]);
    assert.equal(state.execution.rngState, draw.state);

    state = advanceMovement({ ...state, tick: 3 });
    assert.deepEqual(get(state, 1).position, [(2.25 + to) / 2, 1]);
    state = advanceMovement({ ...state, tick: 6 });
    assert.deepEqual(get(state, 1).position, [to, 1]);
});

test("maintenance releases an invalid relation before searching at full capacity", () => {
    let state = battle([
        { definition: blocker, hooks: Hooks.empty(), initial: {}, position: [2, 1] },
        { definition: {
            ...enemy, blockable: {
                volume: 3,
                restrictions: [{ id: "retain-until-next-tick", group: null, value: { allows: current => current.tick === 0 } }],
            },
        }, hooks: Hooks.empty(), initial: {}, position: [2.1, 1] },
        { definition: enemy, hooks: Hooks.empty(), initial: {}, position: [2.2, 1] },
    ]);
    const owner = units.ref(get(state, 0));
    const held = units.ref(get(state, 1));
    const waiting = units.ref(get(state, 2));
    state = blocking.acquire(state, owner, held);
    assert.deepEqual(blocking.blocked(state, owner), [held]);
    state = blocking.advance(state);
    assert.deepEqual(blocking.blocked(state, owner), [held]);

    state = blocking.advance({ ...state, tick: state.tick + 1 });
    assert.equal(blocking.blockerOf(state, held), undefined);
    assert.deepEqual(blocking.blocked(state, owner), [waiting]);
});
