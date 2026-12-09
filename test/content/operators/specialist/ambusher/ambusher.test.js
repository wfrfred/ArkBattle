// Contract: [Ethan](../../../../../docs/content/operators/specialist/ambusher/ethan.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import * as presence from "../../../../../dist/core/unit/capability/presence/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ethan", level: 3 };
const setup = (configuration = {}, state = battle([], { rngState: 7 }), position = [2,1]) =>
    placeOperator(state, create(resolve({ ...profile, ...configuration }, tables)), position);
const enemy = (state, position) => target(state, position, {
    locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
}, { locomotion: { mode: "WALK" } });
const moveSpeed = (state, ref) => {
    const unit = ref.get(state);
    return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
};

test("branch evades physical and Arts independently of being untargetable, and taunt is -1", () => {
    const { state, ref: host } = setup();
    assert.equal(resolveTaunt(state, host.get(state)), -1);
    assert.equal(host.get(state).targetable.restrictions.length, 0);
    for (const type of ["PHYSICAL", "ARTS"]) {
        const result = damage(state, { attackHit: null, source: null, target: host, parameters: parameters(1000, type) });
        assert.equal(result.value.received.reason, "MISS");
    }
    assert.equal(damage(state, { attackHit: null, source: null, target: host, parameters: parameters(100, "TRUE") }).value.application.hpLoss, 100);
});

test("AMB-X keeps same-key candidates in one group, handing over on retreat and removing on exit", () => {
    const first = setup({ module: moduleX });
    const target = enemy(first.state, [3,1]);
    let state = step(target.state, []);
    near(moveSpeed(state, target.ref), 0.8);
    const second = setup({ module: moduleX }, state, [3,1]);
    state = second.state;
    const slows = () => forHost(state, target.ref)
        .filter(effect => effect.definition.id === "ethan/module-slow")
        .toArray();
    near(moveSpeed(state, target.ref), 0.8);
    assert.equal(slows().length, 2);
    assert.equal(slows().find(effect => effect.source === first.ref).lifecycle, "ACTIVE");
    assert.equal(slows().find(effect => effect.source === second.ref).lifecycle, "INACTIVE");
    state = remove(state, first.ref, { reason: "RETREAT" });
    near(moveSpeed(state, target.ref), 0.8);
    assert.equal(slows().length, 1);
    assert.equal(slows()[0].source, second.ref);
    assert.equal(slows()[0].lifecycle, "ACTIVE");
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([6,1]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 1);
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([4,1]));
    state = step(state, []);
    near(moveSpeed(state, target.ref), 0.8);
    state = remove(state, second.ref, { reason: "RETREAT" });
    near(moveSpeed(state, target.ref), 1);
});

test("Ambusher hits all ground targets in range but not airborne targets", () => {
    const host = setup({ skillIndex: 1 });
    const first = target(host.state, [2, 1]);
    const second = target(first.state, [3, 1]);
    const airborne = target(second.state, [3, 1], { layer: { type: "AIR" } });
    const state = advanceUntil(airborne.state, current => current.events.some(event => event.type === "DAMAGE"), 100);
    assert.ok(first.ref.get(state).vitality.health.hp < 10000);
    assert.ok(second.ref.get(state).vitality.health.hp < 10000);
    assert.equal(airborne.ref.get(state).vitality.health.hp, 10000);
});
