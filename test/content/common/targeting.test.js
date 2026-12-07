// Contract: [targeting](../../../docs/architecture/targeting.md#空间与优先级).
import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultRangeDamageCandidates, groundDefaultRangeCandidates, hatred, selectNormalHealTargets } from "../../../dist/content/common/targeting.js";
import { Hooks } from "../../../dist/core/hook.js";
import { all } from "../../../dist/core/unit/query.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import { sort } from "../../../dist/core/common/collection/order.js";
import { World } from "../../../dist/core/geometry/coordinate.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { battle, get } from "../../helpers/battle.js";
import { damage, parameters } from "../../helpers/vitality.js";

function character(position, taunt) {
    return {
        position, hooks: Hooks.empty(), initial: {},
        definition: {
            id: "character", hooks: Hooks.empty(),
            targetable: { category: "DEFAULT", taunt: attribute(taunt, -2, 2), restrictions: [] },
            classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "DREADNOUGHT", extraProfessions: [], groupTags: [] },
        },
    };
}

function enemy(position, destination, taunt = 0, side = "ENEMY") {
    const creation = character(position, taunt);
    const definition = {
        ...creation.definition, id: "enemy",
        classification: { type: "ENEMY", side, rank: "NORMAL", filterTags: [] },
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

function rangeSource(direction) {
    const source = character([3, 1], 0);
    return {
        ...source,
        definition: { ...source.definition, occupancy: { slot: "OCCUPANT" } },
        initial: { occupancy: { tile: [3, 1], direction } },
    };
}

function rangeTarget(creation, layer, category = "DEFAULT") {
    return {
        ...creation,
        definition: {
            ...creation.definition,
            targetable: { ...creation.definition.targetable, category },
            ...(layer === undefined ? {} : { layer: { type: layer } }),
            vitality: vitality(100),
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
    };
}

test("default damage range preserves the candidate order and distinguishes layers, category and explicit direction", () => {
    const state = battle([
        rangeSource("LEFT"),
        rangeTarget(enemy([2, 1]), "AIR"),
        rangeTarget(enemy([2, 1]), "GROUND"),
        rangeTarget(enemy([2, 1]), "GROUND", "DEVICE"),
        rangeTarget(enemy([4, 1]), "GROUND"),
        rangeTarget(enemy([2, 1]), undefined),
    ]);
    const self = get(state, 0);
    assert.deepEqual(ids(defaultRangeDamageCandidates(state, self, [[1, 0]]).toArray()), [1, 2]);
    assert.deepEqual(ids(groundDefaultRangeCandidates(state, self, [[1, 0]]).toArray()), [2]);
    assert.deepEqual(ids(defaultRangeDamageCandidates(state, self, [[-1, 0]]).toArray()), [4]);
});

test("normal healing chooses one eligible target by HP ratio before ordinary hatred", () => {
    let state = battle([
        rangeSource("LEFT"),
        rangeTarget(character([2, 1], 0), "AIR"),
        rangeTarget(character([2, 1], 1), "GROUND"),
        rangeTarget(character([2, 1], 2), "GROUND", "DEVICE"),
        rangeTarget(character([2, 1], 2), undefined),
        rangeTarget(character([4, 1], 2), "GROUND"),
    ]);
    for (const [id, power] of [[1, 40], [2, 30], [3, 90], [4, 90], [5, 90]]) {
        state = damage(state, { source: null, target: get(state, id).ref, parameters: parameters(power, "TRUE") }).state;
    }
    const select = current => selectNormalHealTargets(current, get(current, 0), [[1, 0]]).map(ref => ref.id);
    assert.deepEqual(select(state), [1]);
    state = damage(state, { source: null, target: get(state, 2).ref, parameters: parameters(10, "TRUE") }).state;
    assert.deepEqual(select(state), [2]);
});
