// Contract: [Cloudtrail](../../../../../docs/content/operators/specialist/skyranger/cloudtrail.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import { resolve } from "../../../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { forHost, install, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { liftoff } from "../../../../../dist/core/effects/liftoff.js";
import { sluggish, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";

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

test("Cloudtrail resolves both skills and the ground/air talent upgrades", () => {
    const base = resolve(config, tables);
    assert.equal(base.airScale, 1.12);
    assert.equal(base.groundDefense, 0.12);
    assert.deepEqual([base.skill.groundLimit, base.skill.totalLimit, base.skill.sluggishTicks], [2,3,45]);
    const one = resolve({ ...config, elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }, tables);
    assert.equal(one.airScale, 1);
    assert.equal(one.groundDefense, 0);
    assert.equal(one.skill.type, "S1");
});

test("both Cloudtrail flight skills reject missing skill range", () => {
    for (const [skillIndex, id] of [[0, "skchr_ctrail_1"], [1, "skchr_ctrail_2"]]) {
        const skillRecord = structuredClone(tables.skills[id]);
        skillRecord.levels[config.skillLevel - 1].rangeId = null;
        const source = { ...tables, skills: { ...tables.skills, [id]: skillRecord } };
        assert.throws(() => resolve({ ...config, skillIndex }, source), /flight skill requires range/);
    }
});

test("S1 has no SP resource or payment hook but activates on deployment; S2 recovers TIME SP", () => {
    const parameters = resolve({ ...config, skillIndex: 0 }, tables);
    const definition = create(parameters);
    const payments = [];
    const host = placeOperator(battle(), {
        ...definition,
        hooks: definition.hooks.set(skill.spPaid, {
            id: "observe-passive-payment", priority: 0,
            invoke(state, { event }) {
                payments.push(event.amount);
                return { state, value: undefined };
            },
        }),
    }, [2, 1]);
    const self = host.ref.get(host.state);
    assert.equal(self.skill.sp, null);
    assert.equal(self.skill.activation.lifecycle, "ACTIVE");
    assert.equal(self.skill.state.phase, "TAKEOFF");
    assert.deepEqual(payments, []);

    const active = cloud();
    const ready = active.ref.get(active.state);
    assert.equal(active.ref.get(advanceTo(active.state, 30)).skill.sp.value, ready.skill.sp.value + 1);
});

test("S1 starts the passive liftoff and physical-only dodge; liftoff survives landing animation", () => {
    const host = cloud(battle(), { skillIndex: 0 });
    let state = host.state;
    const live = () => host.ref.get(state);
    assert.equal(live().skill.activation.lifecycle, "ACTIVE");
    assert.equal(live().skill.state.phase, "TAKEOFF");
    assert.deepEqual(live().range.tiles, host.parameters.skill.range);
    assert.equal(live().blocker.rule.layers[0], "AIR");
    assert.equal(live().layer.type, "GROUND");
    assert.equal(resolveDefense(state, live()), host.parameters.attributes.defense);
    assert.ok(hasEffect(state, host.ref, liftoff));
    const attacker = enemy(state, [4, 1], "AIR");
    state = attacker.state;
    // An Arts hit does not consume the S1 physical dodge draw.
    const rng = state.execution.rngState;
    state = damage(state, { source: attacker.ref, target: host.ref, parameters: damageParameters(10, "ARTS") }).state;
    assert.equal(state.execution.rngState, rng);
    state = damage(state, { source: attacker.ref, target: host.ref, parameters: damageParameters(10) }).state;
    assert.notEqual(state.execution.rngState, rng);
    state = advanceTo(state, 30);
    assert.equal(live().skill.state.phase, "TAKEOFF");
    state = step(state, []);
    assert.equal(live().skill.state.phase, "FLIGHT");
    assert.deepEqual(live().range.tiles, host.parameters.skill.range);

    state = skill.finish(state, skill.ref(live().skill.activation));
    assert.ok(hasEffect(state, host.ref, liftoff));
    assert.equal(live().skill.state.phase, "LANDING");
    assert.deepEqual(live().range.tiles, host.parameters.skill.range);
    assert.ok(!forHost(state, host.ref).some(effect => effect.definition.id === "protection/dodge"));
    const landingStarted = state.tick;
    state = advanceUntil(state, current => !hasEffect(current, host.ref, liftoff), 31);
    assert.equal(state.tick - landingStarted, 31);
    assert.deepEqual(live().range.tiles, host.parameters.range);
    assert.equal(live().blocker.rule.layers[0], "GROUND");
    assert.ok(Math.abs(resolveDefense(state, live()) - host.parameters.attributes.defense * 1.12) < 1e-6);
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
    const baseline = resolveAttack(state, host.ref.get(state));
    state = skill.modify(state, host.ref, 100, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    assert.deepEqual(host.ref.get(state).range.tiles, host.parameters.skill.range);
    assert.equal(host.ref.get(state).blocker.rule.layers[0], "AIR");
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    assert.deepEqual(host.ref.get(state).range.tiles, host.parameters.skill.range);
    const changed = refs => refs.filter(ref => ref.get(state).vitality.health.hp < 20000);
    assert.equal(changed(ground).length, 2);
    assert.equal(changed(airborne).length, 1);
    assert.ok(!ground.some(ref => hasEffect(state, ref, sluggish)));
    const slowed = changed(airborne)[0];
    assert.ok(hasEffect(state, slowed, sluggish));
    const applied = forHost(state, slowed).find(effect => effect.definition === sluggish);
    assert.equal(applied.expiration.type, "DURATION");
    assert.equal(applied.expiration.duration, host.parameters.skill.sluggishTicks);
    assert.equal(applied.resistable, false);
    for (const ref of [...changed(ground), ...changed(airborne)]) {
        assert.ok(Math.abs((20000 - ref.get(state).vitality.health.hp) - baseline * 1.9 * 1.12) < 1e-5);
    }
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    state = advanceTo(state, state.tick + host.parameters.skill.sluggishTicks - 1);
    assert.ok(hasEffect(state, slowed, sluggish));
    state = step(state, []);
    assert.ok(!hasEffect(state, slowed, sluggish));
});

test("S2 prioritizes the blocked group by hatred, without selecting a blocked in-range target twice", () => {
    const host = cloud();
    const first = enemy(host.state, [2.1, 1], "AIR", -2);
    const second = enemy(first.state, [2.2, 1], "AIR", -1);
    const ranged = enemy(second.state, [4, 1], "GROUND", 2);
    const other = enemy(ranged.state, [4, 1], "GROUND", 1);
    let state = update(other.state, host.ref, blocker.setCapacityContribution({
        id: "extra-block", group: null, value: [{ type: "ADD", value: 1 }],
    }));
    state = skill.modify(state, host.ref, 100, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    state = acquire(state, host.ref, first.ref);
    state = acquire(state, host.ref, second.ref);
    state = advanceUntil(state, current => host.ref.get(current).action.actions.get("flight-attack").execution !== null, 100);
    const attack = host.ref.get(state).action.actions.get("flight-attack").execution;
    assert.deepEqual(attack.state.round.targets, [second.ref, first.ref, ranged.ref]);
});

test("Interruption of an active takeoff/landing invokes its mode completion without finishing the skill early", () => {
    const host = cloud(battle(), { skillIndex: 0 });
    let state = step(host.state, []);
    assert.ok(host.ref.get(state).action.actions.get("takeoff").execution);
    const options = { source: null, scopes: [], resistable: false, enabled: true, expiration: { type: "INFINITE" } };
    const stunned = install(state, host.ref, stun, options);
    state = stunned.state;
    assert.equal(host.ref.get(state).skill.state.phase, "FLIGHT");
    assert.deepEqual(host.ref.get(state).range.tiles, host.parameters.skill.range);
    assert.ok(host.ref.get(state).skill.activation);
    assert.ok(hasEffect(state, host.ref, liftoff));
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.equal(host.ref.get(state).skill.state.phase, "LANDING");
    assert.deepEqual(host.ref.get(state).range.tiles, host.parameters.skill.range);
    state = removeEffect(state, stunned.value);
    state = step(state, []);
    assert.ok(host.ref.get(state).action.actions.get("landing").execution);
    state = install(state, host.ref, stun, options).state;
    assert.equal(host.ref.get(state).skill.state.phase, "GROUND");
    assert.deepEqual(host.ref.get(state).range.tiles, host.parameters.range);
    assert.ok(!hasEffect(state, host.ref, liftoff));
});

test("S2 may start again during landing without a stale transition completing the new flight", () => {
    const host = cloud();
    let state = skill.modify(host.state, host.ref, 100, false).state;
    state = skill.activate(state, skill.ref(host.ref.get(state).skill), null).state;
    state = advanceUntil(state, current => host.ref.get(current).skill.state.phase === "FLIGHT", 100);
    const stored = host.ref.get(state).skill.state.flight;
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    state = step(state, []);
    assert.ok(host.ref.get(state).action.actions.get("landing").execution);

    state = skill.modify(state, host.ref, 100, false).state;
    state = skill.activate(state, skill.ref(host.ref.get(state).skill), null).state;
    assert.equal(host.ref.get(state).skill.state.phase, "TAKEOFF");
    assert.equal(host.ref.get(state).skill.state.flight, stored);
    assert.equal(host.ref.get(state).action.actions.get("landing").execution, null);
    assert.ok(hasEffect(state, host.ref, liftoff));
    state = advanceUntil(state, current => host.ref.get(current).skill.state.phase === "FLIGHT", 100);
    assert.ok(hasEffect(state, host.ref, liftoff));
});
