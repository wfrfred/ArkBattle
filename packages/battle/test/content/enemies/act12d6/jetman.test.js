// Contract: [喷气人](../../../../../../docs/content/enemies/act12d6/jetman.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveType } from "../../../../dist/core/unit/capability/layer/index.js";
import { shiftable, unbalance } from "../../../../dist/core/unit/capability/shifting/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function defend(state) {
    return target(state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
}

function encounter(tick = 0, destination = null) {
    const enemy = spawnEnemy(battle(), "enemy_2004_balloon", "WALK", { destination });
    const guard = defend(advanceTo(enemy.state, tick));
    return { state: guard.state, jetman: enemy.ref, guard: guard.ref };
}

function speed(state, ref) {
    const unit = ref.get(state);
    return resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit) * 30;
}

test("Jetman finishes its opening melee attack before casting TakeOff", () => {
    const { state, guard, jetman } = encounter();
    assert.equal(guard.get(advanceTo(state, 20)).vitality.health.hp, 10000);
    assert.equal(guard.get(advanceTo(state, 21)).vitality.health.hp, 9600);
    assert.ok(jetman.get(advanceTo(state, 51)).blockable.relation);
    assert.equal(resolveType(jetman.get(advanceTo(state, 52))), "AIR");
});

test("a late block starts the full detector wait and takeoff cancels the pending hit", () => {
    const { state, guard, jetman } = encounter(94);
    assert.ok(jetman.get(advanceTo(state, 105)).blockable.relation);
    const airborne = advanceTo(state, 106);
    assert.equal(jetman.get(airborne).blockable.relation, null);
    assert.equal(resolveType(jetman.get(airborne)), "AIR");
    assert.equal(guard.get(advanceTo(airborne, 310)).vitality.health.hp, 10000);
});

test("flight follows the walking route with a short takeoff slowdown and resists impulses", () => {
    const { state, jetman } = encounter(0, [6, 1]);
    const launch = advanceTo(state, 52);
    const pushed = unbalance.applyImpulse(launch, jetman, [1, 0]).state;
    assert.equal(shiftable.isUnbalanced(jetman.get(pushed)), false);
    assert.equal(jetman.get(launch).locomotion.mode, "WALK");
    assert.ok(Math.abs(speed(advanceTo(launch, 96), jetman) - 0.12) < 1e-8);
    const cruise = advanceTo(launch, 97);
    assert.ok(Math.abs(speed(cruise, jetman) - 1.2) < 1e-8);
    assert.ok(jetman.get(advanceTo(cruise, 140)).position[0] > jetman.get(cruise).position[0]);
});

test("landing restores ground targeting before blocking and melee resume", () => {
    const { state, jetman, guard } = encounter();
    assert.equal(resolveType(jetman.get(advanceTo(state, 261))), "AIR");
    const landed = advanceTo(state, 262);
    assert.equal(resolveType(jetman.get(landed)), "GROUND");
    assert.equal(speed(landed, jetman), 0.1);
    assert.equal(jetman.get(advanceTo(landed, 301)).blockable.relation, null);
    const engaged = advanceTo(landed, 302);
    assert.ok(jetman.get(engaged).blockable.relation);
    assert.equal(speed(engaged, jetman), 0.8);
    assert.equal(guard.get(advanceTo(engaged, 330)).vitality.health.hp, 9200);
});

test("the 25-second cooldown starts when the blocked Jetman casts TakeOff", () => {
    const { state, guard, jetman } = encounter(94);
    const free = remove(advanceTo(state, 106), guard, { reason: "RETREAT" });
    const early = defend(advanceTo(free, 843));
    const ready = defend(advanceTo(free, 844));
    assert.equal(resolveType(jetman.get(advanceTo(early.state, 856))), "GROUND");
    assert.equal(resolveType(jetman.get(advanceTo(ready.state, 856))), "AIR");
});
