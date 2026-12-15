// Contract: [Cloudtrail](../../../../../../../docs/content/operators/specialist/skyranger/cloudtrail.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import { resolve } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { setContribution } from "../../../../../dist/core/unit/capability/layer/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { liftoff } from "../../../../../dist/core/effects/liftoff.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, advanceTo } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const config = { elite: 2, level: 70, potential: 5, trust: 100, module: null, skillIndex: 1, skillLevel: 10 };
function cloud(state = battle(), override = {}) {
    const parameters = resolve({ ...config, ...override }, tables);
    return { parameters, ...placeOperator(state, create(parameters), [2,1]) };
}
function enemy(state, position, layer = "GROUND", taunt = 0) {
    return target(state, position, {
        layer: { type: layer }, blockable: { volume: 1, restrictions: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        vitality: vitality(20000),
    });
}
function hasEffect(state, unit, definition) {
    return forHost(state, unit).some(effect => effect.lifecycle === "ACTIVE" && effect.definition === definition);
}

test("Cloudtrail keeps skill range until landing even when the skill ends during takeoff", () => {
    const host = cloud(battle(), { skillIndex: 0 });
    assert.deepEqual(host.ref.get(host.state).range.tiles, host.parameters.skill.range);
    const takeoff = step(host.state, []);
    const flight = advanceTo(takeoff, 35);
    assert.deepEqual(host.ref.get(flight).range.tiles, host.parameters.skill.range);
    for (const active of [takeoff, flight]) {
        const landing = skill.finish(active, skill.ref(host.ref.get(active).skill.activation));
        assert.deepEqual(host.ref.get(landing).range.tiles, host.parameters.skill.range);
        const ground = enemy(landing, [2.2, 1]);
        const descending = step(ground.state, []);
        assert.equal(blockerOf(descending, ground.ref), undefined);
        const landed = advanceUntil(descending, current => blockerOf(current, ground.ref) === host.ref, 40);
        assert.deepEqual(host.ref.get(landed).range.tiles, host.parameters.range);
    }
});

test("Cloudtrail talent swaps grounded defense for airborne damage", () => {
    const host = cloud();
    const victim = enemy(host.state, [3, 1]);
    let state = victim.state;
    const live = () => host.ref.get(state);
    const base = host.parameters.attributes.defense;
    assert.ok(Math.abs(resolveDefense(state, live()) - base * 1.12) < 1e-6);
    state = skill.modify(state, host.ref, 100, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    assert.equal(resolveDefense(state, live()), base);
    const attack = resolveAttack(state, live());
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    assert.ok(Math.abs((20000 - victim.ref.get(state).vitality.health.hp) - attack * 1.12) < 1e-5);
    state = skill.finish(state, skill.ref(live().skill.activation));
    state = advanceUntil(state, current => !hasEffect(current, host.ref, liftoff), 40);
    assert.ok(Math.abs(resolveDefense(state, live()) - base * 1.12) < 1e-6);
});

test("S2 attacks at most two ground targets and three total and slows only airborne targets", () => {
    const host = cloud();
    let state = host.state;
    const ground = [], airborne = [];
    for (let i=0; i<3; i++) {
        const target = enemy(state, [4, 1], "GROUND", 2);
        state = target.state; ground.push(target.ref);
    }
    for (let i=0; i<2; i++) {
        const target = enemy(state, [4, 1], "AIR", 0);
        state = target.state; airborne.push(target.ref);
    }
    state = skill.modify(state, host.ref, 100, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = advanceUntil(state, current => projectiles.all(current).some(p => p.definition.id === "projectile_chr_ctrail_s2"), 100);
    state = update(state, ground[0], setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" }));
    state = update(state, airborne[0], setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "GROUND" }));
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    const changed = refs => refs.filter(ref => ref.get(state).vitality.health.hp < 20000);
    assert.equal(changed(ground).length, 2);
    assert.equal(changed(airborne).length, 1);
    assert.ok(changed(ground).includes(ground[0]));
    assert.ok(changed(airborne).includes(airborne[0]));
    assert.ok(hasEffect(state, ground[0], sluggish));
    assert.ok(!hasEffect(state, airborne[0], sluggish));
});
