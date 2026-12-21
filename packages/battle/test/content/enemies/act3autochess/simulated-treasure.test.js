// Contract: [模拟宝藏](../../../../../../docs/content/enemies/act3autochess/simulated-treasure.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../dist/core/battle/battlefield.js";
import { damage as selectable, healing } from "../../../../dist/core/battle/targeting/index.js";
import { get } from "../../../../dist/core/battlefield/map/map.js";
import { install } from "../../../../dist/core/effect/index.js";
import { groundBound, isGroundBound, isTeleportImmune } from "../../../../dist/core/effects/abnormal/index.js";
import { untargetable } from "../../../../dist/core/effects/visibility.js";
import { push } from "../../../../dist/core/unit/capability/shifting/index.js";
import { allowsRestrictions } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { damage, parameters } from "../../../helpers/vitality.js";

const position = [1, 1];
const tile = state => get(state.battlefield.map, position).state;
const treasure = state => spawnEnemy(state, "enemy_9038_achest", "WALK", { destination: null });

test("treasure clears the occupant and restores only the placement it replaced", () => {
    const initial = battle();
    const before = { ...tile(initial), placement: "MELEE", siteCondition: Symbol() };
    const occupant = target(updateTile(initial, position, before), position, {
        side: { value: "ALLY" }, occupancy: { slot: "OCCUPANT" },
    }, { occupancy: { tile: position, direction: "RIGHT" } });
    const chest = treasure(occupant.state);
    assert.equal(occupant.ref.get(chest.state), undefined);
    assert.deepEqual(tile(chest.state), { ...before, placement: "NONE", siteCondition: null });

    const changed = updateTile(chest.state, position, { ...tile(chest.state), passability: "WALK_ONLY" });
    const enemy = target(changed, [3, 1]);
    const destroyed = damage(enemy.state, {
        source: enemy.ref, target: chest.ref, attackHit: null, parameters: parameters(100, "TRUE"),
    }).state;
    assert.equal(chest.ref.get(destroyed), undefined);
    assert.deepEqual(tile(destroyed), { ...before, passability: "WALK_ONLY" });
});

test("treasure rejects allied selection, healing even with selection bypass, and pushes", () => {
    const ally = target(battle(), position, { side: { value: "ALLY" } });
    const enemy = target(ally.state, [3, 1], { shifter: { baseForceLevel: attribute(0) } });
    const chest = treasure(enemy.state);
    const state = damage(chest.state, {
        source: enemy.ref, target: chest.ref, attackHit: null, parameters: parameters(10, "TRUE"),
    }).state;
    const unit = chest.ref.get(state);
    assert.equal(unit.vitality.health.hp, 90);
    assert.ok(isTeleportImmune(state, chest.ref));
    const attempted = install(state, chest.ref, groundBound, effectInitial);
    assert.equal(isGroundBound(attempted.state, chest.ref), false);
    assert.ok(selectable(enemy.ref.get(state))(state)(unit));
    assert.equal(allowsRestrictions(state, ally.ref.get(state))(unit), false);
    assert.equal(healing(ally.ref.get(state), () => true)(state)(unit), false);
    assert.equal(push(state, enemy.ref, chest.ref, { forceLevel: 3, direction: [1, 0] }).value, null);
});

test("only hostile ground contact destroys treasure, including untargetable enemies at the rim", () => {
    const air = target(battle(), position, { layer: { type: "AIR" } });
    const ground = target(air.state, [1.61, 1]);
    const chest = treasure(install(ground.state, ground.ref, untargetable, effectInitial).state);
    const idle = advanceTo(chest.state, 1);
    assert.ok(chest.ref.get(idle));
    const moved = update(idle, ground.ref, setPosition([1.59, 1]));
    const end = advanceTo(moved, 2);
    assert.equal(chest.ref.get(end), undefined);
    assert.equal(tile(end).placement, "ALL");
    assert.equal(ground.ref.get(end).vitality.health.hp, 10000);
});
