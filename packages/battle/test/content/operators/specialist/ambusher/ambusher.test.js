// Contract: [Ambusher](../../../../../../../docs/content/operators/specialist/ambusher/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import { resolve as resolveMizuki } from "../../../../../dist/content/operators/specialist/ambusher/mizuki/parameters.js";
import { create as createMizuki } from "../../../../../dist/content/operators/specialist/ambusher/mizuki/unit.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import * as presence from "../../../../../dist/core/unit/capability/presence/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, chargeAndRequest, near } from "../../../../helpers/scenario.js";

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

test("Ambushers remain targetable at -1 taunt and can evade physical and Arts damage", () => {
    const { state: initial, ref: host } = setup();
    const { state, ref: attacker } = target(initial, [3, 1]);
    assert.equal(resolveTaunt(state, host.get(state)), -1);
    assert.ok(targeting.damage(attacker.get(state))(state)(host.get(state)));
    for (const type of ["PHYSICAL", "ARTS"]) {
        const result = damage(state, { attackHit: null, source: null, target: host, parameters: parameters(1000, type) });
        assert.equal(result.value.received.reason, "MISS");
    }
    assert.equal(damage(state, { attackHit: null, source: null, target: host, parameters: parameters(100, "TRUE") }).value.application.hpLoss, 100);
});

test("AMB-X slows once across two sources, persists after one retreats and ends on exit", () => {
    const first = setup({ module: moduleX });
    const target = enemy(first.state, [3,1]);
    let state = step(target.state, []);
    near(moveSpeed(state, target.ref), 0.8);
    const second = setup({ module: moduleX }, state, [3,1]);
    state = second.state;
    near(moveSpeed(state, target.ref), 0.8);
    state = remove(state, first.ref, { reason: "RETREAT" });
    near(moveSpeed(state, target.ref), 0.8);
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

test("AMB-X slows with distinct names stack only inside both current ranges", () => {
    const ethan = setup({ module: moduleX }, battle([]), [4, 1]);
    const mizuki = placeOperator(ethan.state, createMizuki(resolveMizuki({
        ...profile, skillIndex: 2, module: { id: "uniequip_002_mizuki", level: 1 },
    }, tables)), [2, 1]);
    const victim = enemy(mizuki.state, [5, 1]);
    let state = step(victim.state, []);
    near(moveSpeed(state, victim.ref), 0.8);
    state = chargeAndRequest(state, mizuki.ref, 60);
    state = advanceUntil(state, s => mizuki.ref.get(s).skill.activation !== null, 35);
    state = step(state, []);
    near(moveSpeed(state, victim.ref), 0.64);
    state = skills.finish(state, skills.ref(mizuki.ref.get(state).skill.activation));
    near(moveSpeed(step(state, []), victim.ref), 0.8);
});

test("AMB-Y replaces the base dodge with one 65% check", () => {
    const definition = createMizuki(resolveMizuki({
        ...profile, module: { id: "uniequip_003_mizuki", level: 1 },
    }, tables));
    const hit = seed => {
        const host = placeOperator(battle([], { rngState: seed }), definition, [2, 1]);
        return damage(host.state, { attackHit: null, source: null, target: host.ref, parameters: parameters(1000, "ARTS") }).value;
    };
    // Seed 1 opens at 0.627. Seed 2 draws 0.734 then 0.325, exposing a second dodge check.
    assert.equal(hit(1).received.reason, "MISS");
    assert.equal(hit(2).type, "APPLIED");
});
