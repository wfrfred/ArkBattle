import { vitality } from "../../helpers/attribute.js";
// Contract: [occupancy](../../../../../docs/architecture/occupancy.md).
import { Hooks } from "../../../dist/core/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as createPlatform } from "../../../dist/content/devices/shooting-platform.js";
import { remove, update } from "../../../dist/core/unit/operations.js";
import { get as getTile } from "../../../dist/core/battlefield/map/map.js";
import { Tile } from "../../../dist/core/geometry/coordinate.js";
import { calculateOffset, search, blockerOf } from "../../../dist/core/battle/blocking/index.js";
import { sides, blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { battle as createBattle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";

const first = [2, 1];
const second = [5, 1];
function passenger(state, tile = first, rule = blocker.ground) {
    return spawn(state, {
        id: "passenger", hooks: Hooks.empty(), occupancy: { slot: "OCCUPANT" }, presence: {},
        side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] }, vitality: vitality(100),
        blocker: { calculateOffset, rule, capacity: 1, restrictions: [{ id: "opposing-side", group: null, value: sides("ENEMY") }] },
    }, Tile.center(tile), { occupancy: { tile, direction: null } });
}
function platform(state) {
    return spawn(state, createPlatform({
        maxHp: 100, recoverySpeed: 0, taunt: -1, groupTags: [],
    }), Tile.center(first), { occupancy: { tile: first, direction: null } });
}
function fixture() {
    return createBattle([], { rows: 3, columns: 12, siteCondition: normalSite, rngState: 0 });
}
function target(state, position = [2.25, 1], layer = "GROUND") {
    return spawn(state, {
        id: "blocking-target", hooks: Hooks.empty(), side: { value: "ENEMY" },
        presence: {}, vitality: vitality(100), layer: { type: layer },
        blockable: { volume: 1, restrictions: [] },
    }, position);
}
function holder(state) {
    return spawn(state, {
        id: "blocking-holder", hooks: Hooks.empty(), side: { value: "ALLY" },
        presence: {}, vitality: vitality(100),
        blocker: { calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 1 }, restrictions: [{ id: "opposing-side", value: sides("ENEMY"), group: null }] },
    }, [2, 1]);
}

test("a platform suppresses its ground passenger without disabling other blockers on the tile", () => {
    const rider = passenger(fixture());
    const enemy = target(rider.state);
    const other = holder(enemy.state);
    let battle = search(other.state, rider.ref);
    assert.equal(blockerOf(battle, enemy.ref), rider.ref);
    battle = platform(battle).state;
    assert.equal(blockerOf(battle, enemy.ref), undefined);
    assert.equal(getTile(battle.battlefield.map, first).state.allowsBlocking, true);
    assert.equal(getTile(battle.battlefield.map, first).state.placement, "RANGED");
    assert.equal(getTile(battle.battlefield.map, first).state.walkCost, 1000);
    battle = search(battle, other.ref);
    assert.equal(blockerOf(battle, enemy.ref), other.ref);
});

test("a platform permits air blocking but forbids ground blocking independently of terrain exemption", () => {
    const device = platform(fixture());
    const rider = passenger(device.state, first, { ...blocker.air, layers: ["GROUND", "AIR"] });
    const aerial = target(rider.state, [2.25, 1], "AIR");
    const ground = target(aerial.state, [2.1, 1]);
    let battle = search(ground.state, rider.ref);
    assert.equal(blockerOf(battle, aerial.ref), rider.ref);
    assert.equal(blockerOf(battle, ground.ref), undefined);
    battle = update(battle, rider.ref, blocker.setRule({ ...blocker.ground, ignoreTerrain: true }));
    assert.equal(blockerOf(battle, aerial.ref), undefined);
    battle = search(battle, rider.ref);
    assert.equal(blockerOf(battle, ground.ref), undefined);
});

test("removing a platform kills its own passenger and restores the tile", () => {
    const device = platform(fixture());
    const rider = passenger(device.state);
    const other = passenger(rider.state, second);
    const battle = remove(other.state, device.ref, { reason: "SCRIPT" });
    assert.equal(rider.ref.get(battle), undefined);
    assert.equal(battle.events.find(entry => entry.type === "UNIT_REMOVED" && entry.unitId === rider.ref.id).reason, "DEATH");
    assert.ok(other.ref.get(battle));
    assert.equal(getTile(battle.battlefield.map, first).state.elevation, "LOWLAND");
});
