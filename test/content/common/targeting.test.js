// Contract: [targeting](../../../docs/architecture/targeting.md#空间与优先级).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hatred, prioritize } from "../../../dist/content/common/targeting.js";
import { Hooks } from "../../../dist/core/hook.js";
import { all } from "../../../dist/core/unit/query.js";
import { hasTargetable } from "../../../dist/core/unit/capability/targetable/capability.js";
import { sort } from "../../../dist/core/common/collection/order.js";
import { World } from "../../../dist/core/geometry/coordinate.js";
import { attribute } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";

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

test("secondary priority swaps matching targets into the prefix before the final limit", () => {
    const ordered = ["G1", "G2", "G3", "F1", "F2"];
    assert.deepEqual(prioritize(ordered, target => target.startsWith("F")), ["F1", "F2", "G3", "G1", "G2"]);
});
