// Contract: [targeting](../../../../../docs/architecture/targeting.md#空间与优先级).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hatred, presentEnemy, melee, hasMelee } from "../../../dist/content/common/targeting.js";
import { Hooks } from "../../../dist/core/hook.js";
import { all, ref, update } from "../../../dist/core/unit/index.js";
import { hasTargetable, setCategory } from "../../../dist/core/unit/capability/targetable/capability.js";
import { sort } from "../../../dist/core/common/collection/order.js";
import { World } from "../../../dist/core/geometry/coordinate.js";
import { fromTiles } from "../../../dist/core/geometry/range.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { battle, get } from "../../helpers/battle.js";
import { target } from "../../helpers/scenario.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { acquire, calculateOffset } from "../../../dist/core/battle/blocking/index.js";
import { disappear } from "../../../dist/core/unit/capability/presence/index.js";

function character(position, taunt) {
    return {
        position, hooks: Hooks.empty(), initial: {},
        definition: {
            id: "character", hooks: Hooks.empty(),
            targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(taunt, -2, 2), restrictions: [] },
            side: { value: "ALLY" },
        },
    };
}

function enemy(position, destination, taunt = 0, side = "ENEMY") {
    const creation = character(position, taunt);
    const definition = {
        ...creation.definition, id: "enemy",
        targetable: { ...creation.definition.targetable, hatred: "ROUTE_DISTANCE" },
        side: { value: side }, rank: { value: "NORMAL" },
    };
    if (destination === undefined) return { ...creation, definition };
    return {
        ...creation,
        definition: {
            ...definition,
            route: { alwaysCheckCurrentPoint: true },
            locomotion: { speed: attribute(0), halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
        },
        initial: {
            locomotion: { mode: "WALK" },
            route: { plan: { startPosition: World.toTile(position), destination: destination === null ? null : { type: "MOVE", position: destination }, checkpoints: [] }, offset: [0, 0] },
        },
    };
}

const candidates = state => all(state).filter(hasTargetable);
const ids = targets => targets.map(target => target.ref.id);

test("ordinary hatred combines character deployment order and enemy remaining route distance regardless of side", () => {
    const state = battle([
        character([0, 1], 1),
        enemy([1, 0], [7, 0], 0, "ALLY"),
        enemy([6, 0], [7, 0]),
        enemy([2, 0], [7, 0], 2),
        character([0, 2], 1),
    ]);

    // Viewed from [0, 0], enemy 1 is closer than enemy 2, but has farther to travel.
    assert.deepEqual(ids(sort(candidates(state), hatred(state))), [4, 0, 3, 2, 1]);
});

test("ordinary hatred treats unavailable route distance as zero and uses weight buckets before the UID tie-break", () => {
    const state = battle([
        enemy([0, 0], undefined),
        enemy([4.94, 0], [7, 0]),
        enemy([3, 0], null),
        enemy([4.98, 0], [7, 0]),
        enemy([5.01, 0], [7, 0]),
    ]);

    // The longer of the two nearby routes has the smaller UID; reverse the input
    // to distinguish the UID tie-break from stable sorting. The closest route
    // is in a different bucket even though the distance difference is < 0.1.
    assert.deepEqual(ids(sort(candidates(state).toArray().reverse(), hatred(state))), [0, 2, 4, 1, 3]);
});

test("ordinary hatred follows the declared policy even without classification", () => {
    const routed = enemy([1, 0], [7, 0], 1);
    const { side, rank, ...unclassified } = routed.definition;
    const state = battle([
        { ...routed, definition: { ...unclassified, side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] } } },
        { ...routed, definition: unclassified },
        { ...routed, definition: {
            ...routed.definition,
            targetable: { ...routed.definition.targetable, hatred: "CREATION_ORDER" },
        } },
        character([0, 2], 0),
    ]);

    assert.deepEqual(ids(sort(candidates(state), hatred(state))), [2, 0, 1, 3]);
});

test("present enemy counts living ranked enemies without ordinary target eligibility", () => {
    const { targetable, ...definition } = enemy([0, 1]).definition;
    const counted = { ...definition, vitality: vitality(100), presence: {} };
    const ally = { ...counted, side: { value: "ALLY" } };
    const neutral = { ...counted, side: { value: "NEUTRAL" } };
    const { rank, ...unranked } = counted;
    const device = { ...unranked, profession: { base: "TRAP", sub: null, extra: [] } };
    const { side, ...withoutSide } = counted;
    const { vitality: omitted, ...withoutVitality } = counted;
    let state = battle([counted, ally, device, counted, withoutVitality, neutral, withoutSide].map((definition, x) => ({
        definition, position: [x, 1], hooks: Hooks.empty(), initial: {},
    })));
    assert.deepEqual(ids(all(state).filter(presentEnemy).toArray()), [0, 3]);
    state = update(state, ref(get(state, 3)), disappear());
    assert.deepEqual(ids(all(state).filter(presentEnemy).toArray()), [0]);
});

test("ordinary melee takes the actual blocked target first and fills remaining slots without repeats", () => {
    const actor = target(battle(), [0, 0], {
        side: { value: "ALLY" }, occupancy: { slot: "OCCUPANT" },
        blocker: { capacity: 1, rule: blocker.ground, restrictions: [], calculateOffset },
    }, { occupancy: { tile: [0, 0], direction: "RIGHT" } });
    const blocked = target(actor.state, [0.6, 0], { blockable: { volume: 1, restrictions: [] } });
    const ranged = target(blocked.state, [1, 0]);
    const air = target(ranged.state, [1, 0], { layer: { type: "AIR" } });
    const device = target(air.state, [1, 0], {
        targetable: { ...ranged.ref.get(air.state).definition.targetable, category: "DEVICE" },
    });
    let state = acquire(device.state, actor.ref, blocked.ref);
    const select = count => melee(state, actor.ref.get(state), fromTiles([[1, 0]], "RIGHT"), count);
    assert.deepEqual(select(2), [blocked.ref, ranged.ref]);
    assert.deepEqual(select(5), [blocked.ref, ranged.ref]);
    assert.equal(hasMelee(state, actor.ref.get(state), []), true);
    state = update(state, blocked.ref, setCategory("DEVICE"));
    assert.deepEqual(select(2), [blocked.ref, ranged.ref]);
});
