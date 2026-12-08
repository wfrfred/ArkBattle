// Contract: [Podenco](../../../../../docs/content/operators/supporter/decel-binder/podenco.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { forHost, install, ref as effectRef, setEnabled } from "../../../../../dist/core/effect/index.js";
import { silence, sluggish, silenceableAction } from "../../../../../dist/core/effects/abnormal/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { cancel as cancelAction, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { createChange } from "../../../../../dist/core/unit/change.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { placeOperator, target, advanceUntil, advanceTo, near } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters as damageParameters } from "../../../../helpers/vitality.js";

const config = { elite: 2, level: 70, potential: 5, trust: 100, module: null, skillIndex: 1, skillLevel: 10 };
const moduleX = { id: "uniequip_002_podego", level: 3 };
const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] };
function podenco(state = battle(), override = {}) {
    const parameters = resolve({ ...config, ...override }, tables);
    return { parameters, ...placeOperator(state, create(parameters), [2,1]) };
}
function enemy(state, position, layer = "GROUND", hooks = Hooks.empty()) {
    return target(state, position, { hooks, layer: { type: layer }, vitality: vitality(20000) });
}
function ally(state, position, profession = "SUPPORTER") {
    return spawn(state, {
        id: "ally", hooks: Hooks.empty(), side: { value: "ALLY" }, profession: { base: profession, sub: profession === "SUPPORTER" ? "DECEL_BINDER" : "CORE_CASTER", extra: [] }, tags: { groups: [], filters: [] },
        layer: { type: "GROUND" }, targetable, vitality: vitality(10000), offense: { attack: attribute(100) },
        hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        action: { speed: attribute(100), interval: attribute(30), engagementAttack: null, definitions: [] },
    }, position);
}
function hasEffect(state, unit, definition) {
    return forHost(state, unit).some(effect => effect.lifecycle === "ACTIVE" && effect.definition === definition);
}
function activate(state, host) {
    state = skill.modify(state, host, 100, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const relocate = (state, target, position) => update(state, target, createChange(self => ({ ...self, position })));

test("Podenco's module talent upgrades add the stage-specific gardener speed", () => {
    for (const [level, speed] of [[1, 0], [2, 3], [3, 5]]) {
        const value = resolve({ ...config, module: { ...moduleX, level } }, tables);
        assert.deepEqual(value.gardener, { attack: 0.11, speed });
    }
    assert.equal(resolve({ ...config, elite: 0, level: 45, skillIndex: 0, skillLevel: 4 }, tables).gardener, null);
});

test("Gardener applies existing and new supporters, not other professions; module SP recovery speed follows each Effect Tick", () => {
    const earlier = ally(battle(), [1, 1]);
    const host = podenco(earlier.state, { module: moduleX });
    const later = ally(host.state, [3, 1]);
    const caster = ally(later.state, [4, 1], "CASTER");
    let state = caster.state;
    assert.equal(resolveAttack(state, earlier.ref.get(state)), 111.00000000000001);
    assert.equal(resolveAttack(state, later.ref.get(state)), 111.00000000000001);
    assert.equal(resolveSpeed(later.ref.get(state)), 105);
    assert.equal(resolveAttack(state, caster.ref.get(state)), 100);
    const target = enemy(state, [3, 1]);
    state = target.state;
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    assert.equal(host.ref.get(state).skill.sp.recovery.periodTicks, 25);
    const module = effectRef(forHost(state, host.ref).find(effect => effect.definition.id === "decel-binder/module-recovery"));
    state = setEnabled(state, module, false);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = setEnabled(state, module, true);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    state = relocate(state, target.ref, [7, 1]);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    assert.equal(host.ref.get(state).skill.sp.recovery.periodTicks, 30);
    state = relocate(state, target.ref, [3, 1]);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(resolveAttack(state, earlier.ref.get(state)), 100);
    assert.equal(resolveAttack(state, later.ref.get(state)), 100);
    assert.equal(resolveSpeed(later.ref.get(state)), 100);
});

test("S2 selects in the current attack range but DEC-X retains its configured fixed range", () => {
    const host = podenco(battle(), { module: moduleX });
    const target = enemy(host.state, [3, 1]);
    let state = update(target.state, host.ref, setTiles([]));
    state = skill.modify(state, host.ref, 100, false).state;
    assert.equal(skill.canActivate(state, host.ref.get(state).skill.ref, null), false);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);
    assert.equal(host.ref.get(state).action.actions.get("normal-attack").execution, null);

    state = update(state, host.ref, setTiles([[1, 0]]));
    assert.equal(skill.canActivate(state, host.ref.get(state).skill.ref, null), true);
    state = activate(state, host.ref);
    assert.deepEqual(host.ref.get(state).action.actions.get("cast-spores").execution.state.round.targets, [target.ref]);
});

test("S2 tracks the locked target at release or uses its initial position if it has left", () => {
    for (const departed of [false, true]) {
        const host = podenco();
        const target = enemy(host.state, [3, 1]);
        let state = activate(target.state, host.ref);
        const cast = host.ref.get(state).action.actions.get("cast-spores").execution;
        assert.deepEqual(cast.state.round.targets, [target.ref]);
        assert.deepEqual(cast.state.round.data.position, [3, 1]);
        state = relocate(state, target.ref, [4, 1]);
        if (departed) state = remove(state, target.ref, { reason: "DEATH", killer: null });

        const cloud = current => projectiles.all(current).find(p => p.definition.id === "projectile_chr_podego_s2");
        state = advanceTo(state, cast.startedAtTick + 21);
        assert.equal(cloud(state), undefined);
        state = step(state, []);
        assert.ok(cloud(state));
        assert.deepEqual(cloud(state).state.destination, departed ? [3, 1] : [4, 1]);
    }
});

test("Cancelling either S2 cast or activation ends the paired instance before release", () => {
    for (const cancelCast of [false, true]) {
        const host = podenco();
        const target = enemy(host.state, [3, 1]);
        let state = activate(target.state, host.ref);
        const unit = host.ref.get(state);
        const execution = unit.action.actions.get("cast-spores").execution.ref;
        const activation = unit.skill.activation.ref;
        state = cancelCast
            ? cancelAction(state, execution, "INTERRUPTED")
            : skill.cancel(state, activation, "INTERRUPTED");
        assert.equal(execution.get(state), undefined);
        assert.equal(activation.get(state), undefined);
        assert.ok(!projectiles.all(state).some(p => p.definition.id === "projectile_chr_podego_s2"));
    }
});

test("S1 substitutes healing for attack and prefers lowest HP ratio", () => {
    const host = podenco(battle(), { skillIndex: 0 });
    const first = ally(host.state, [3, 1]);
    const second = ally(first.state, [2, 0]);
    const target = enemy(second.state, [3, 1]);
    let state = damage(target.state, { source: target.ref, target: first.ref, parameters: damageParameters(2000) }).state;
    state = damage(state, { source: target.ref, target: second.ref, parameters: damageParameters(4500) }).state;
    state = activate(state, host.ref);
    const attack = resolveAttack(state, host.ref.get(state));
    const startedAt = host.ref.get(state).action.actions.get("normal-heal").execution.startedAtTick;
    state = advanceTo(state, startedAt + 21);
    assert.ok(!state.events.some(event => event.type === "ACTION_RELEASED"));
    state = step(state, []);
    assert.ok(state.events.some(event => event.type === "ACTION_RELEASED"));
    state = advanceUntil(state, current => hp(current, second.ref) > 5500, 100);
    assert.equal(hp(state, first.ref), 8000);
    near(hp(state, second.ref), 5500 + attack);
    assert.equal(hp(state, target.ref), 20000);
});

test("S1 healing follows the current footprint rather than the base range", () => {
    const host = podenco(battle(), { skillIndex: 0 });
    const original = ally(host.state, [3, 1]);
    const expanded = ally(original.state, [5, 1]);
    let state = damage(expanded.state, { source: null, target: original.ref, parameters: damageParameters(4000) }).state;
    state = damage(state, { source: null, target: expanded.ref, parameters: damageParameters(2000) }).state;
    state = update(state, host.ref, setTiles([[3, 0]]));
    state = activate(state, host.ref);
    assert.deepEqual(host.ref.get(state).action.actions.get("normal-heal").execution.state.round.targets, [expanded.ref]);
    state = advanceUntil(state, current => hp(current, expanded.ref) > 8000, 100);
    assert.equal(hp(state, original.ref), 6000);
});

test("S2 clouds target current area occupants, retain repeated hit clocks after withdrawal, and release control on exit or expiration", () => {
    const host = podenco();
    const target = enemy(host.state, [3, 1], "GROUND");
    const entrant = enemy(target.state, [7, 1], "AIR");
    let state = install(entrant.state, entrant.ref, camouflage, {
        source: null, scopes: [], resistable: false, enabled: true, expiration: { type: "INFINITE" },
    }).state;
    state = activate(state, host.ref);
    state = advanceUntil(state, current => projectiles.all(current).some(p => p.definition.id === "projectile_chr_podego_s2"), 100);
    const power = resolveAttack(state, host.ref.get(state));
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceUntil(state, current => hp(current, target.ref) < 20000, 100);
    const pulse = power * host.parameters.skill.attackScale;
    const firstImpact = state.tick;
    near(hp(state, target.ref), 20000 - pulse);
    assert.ok(hasEffect(state, target.ref, silence));
    assert.ok(hasEffect(state, target.ref, sluggish));
    assert.equal(hp(state, entrant.ref), 20000);
    state = relocate(state, entrant.ref, [3.4, 1]);
    state = step(state, []);
    assert.ok(hasEffect(state, entrant.ref, silence));
    near(hp(state, entrant.ref), 20000 - pulse);
    state = relocate(state, target.ref, [7,1]);
    state = step(state, []);
    assert.ok(!hasEffect(state, target.ref, silence));
    assert.ok(!hasEffect(state, target.ref, sluggish));
    state = relocate(state, target.ref, [3,1]);
    state = step(state, []);
    assert.ok(hasEffect(state, target.ref, silence));
    near(hp(state, target.ref), 20000 - pulse);
    state = advanceTo(state, firstImpact + 29);
    near(hp(state, target.ref), 20000 - pulse);
    state = step(state, []);
    near(hp(state, target.ref), 20000 - 2 * pulse);
    state = advanceUntil(state, current => !projectiles.all(current).some(p => p.definition.id === "projectile_chr_podego_s2"), 200);
    assert.equal(state.tick, firstImpact + 180);
    near(hp(state, target.ref), 20000 - 6 * pulse);
    assert.ok(!hasEffect(state, target.ref, silence));
    assert.ok(!hasEffect(state, target.ref, sluggish));
    assert.ok(!hasEffect(state, entrant.ref, silence));
});

test("S2 can cast again immediately after the first cast ends if SP is restored", () => {
    const host = podenco();
    const target = enemy(host.state, [3, 1]);
    const clouds = state => projectiles.all(state).filter(p => p.definition.id === "projectile_chr_podego_s2").toArray();
    let state = activate(target.state, host.ref);
    const startedAt = host.ref.get(state).action.actions.get("cast-spores").execution.startedAtTick;
    state = advanceTo(state, startedAt + 33);
    assert.ok(host.ref.get(state).skill.activation);
    state = step(state, []);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(clouds(state).length, 1);
    const first = projectiles.ref(clouds(state)[0]);

    state = activate(state, host.ref);
    assert.ok(host.ref.get(state).skill.activation);
    assert.ok(host.ref.get(state).action.actions.get("cast-spores").execution);
    state = advanceUntil(state, current => clouds(current).length === 2, 100);
    assert.ok(first.get(state));
    assert.ok(clouds(state).some(p => projectiles.ref(p) !== first));
    state = advanceUntil(state, current => host.ref.get(current).skill.activation === null, 100);
});

test("Silence may end an enemy action that removes the source; the same spore hit uses the cached launch attack", () => {
    const host = podenco();
    const target = spawn(host.state, {
        id: "interrupting-enemy", hooks: Hooks.empty(), side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { ...targetable, hatred: "ROUTE_DISTANCE" }, layer: { type: "GROUND" }, vitality: vitality(20000),
        hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        action: {
            speed: attribute(100), interval: attribute(30),
            engagementAttack: null, definitions: [silenceableAction({
                id: "silenceable-cast", normalAttack: false, applyWay: "NONE",
                period: { type: "FIXED", ticks: 0 },
                initialize: state => ({ state, value: {} }),
                prepare: state => ({ state, value: {} }),
                onTick: state => state,
                onEnd: state => remove(state, host.ref, { reason: "RETREAT" }),
            }, "INTERRUPT")],
        },
    }, [3,1]);
    let state = activate(target.state, host.ref);
    const power = resolveAttack(state, host.ref.get(state));
    state = advanceUntil(state, current => hp(current, target.ref) < 20000, 100);
    assert.equal(host.ref.get(state), undefined);
    assert.ok(hasEffect(state, target.ref, silence));
    assert.ok(hasEffect(state, target.ref, sluggish));
    assert.equal(forHost(state, target.ref).find(effect => effect.definition === silence).source, host.ref);
    assert.equal(forHost(state, target.ref).find(effect => effect.definition === sluggish).source, null);
    near(hp(state, target.ref), 20000 - power * host.parameters.skill.attackScale);
});

test("S2 installs contacts and hits in candidate order with live attack, reverting to launch attack after retreat", () => {
    const host = podenco();
    const boost = amount => setAttackContribution({
        id: "test/attack-boost", group: null, value: [modifier({ finalAddition: amount })],
    });
    const first = enemy(host.state, [3,1], "GROUND", Hooks.empty().set(targetApplied, {
        id: "change-attack",
        priority: 0,
        invoke(state, { request }) {
            assert.equal(request.attackType, "BUFF");
            const liveSource = host.ref.get(state) === undefined ? null : host.ref;
            assert.equal(request.source, liveSource);
            assert.equal(request.killer, liveSource);
            if (liveSource === null) {
                return { state, value: undefined };
            }
            assert.ok(hasEffect(state, first.ref, silence));
            assert.ok(hasEffect(state, first.ref, sluggish));
            assert.ok(!hasEffect(state, second.ref, silence));
            return { state: update(state, host.ref, boost(150)), value: undefined };
        },
    }));
    const second = enemy(first.state, [3.4,1]);
    let state = activate(second.state, host.ref);
    state = advanceUntil(state, current => projectiles.all(current).some(p => p.definition.id === "projectile_chr_podego_s2"), 100);
    const launchAttack = resolveAttack(state, host.ref.get(state));
    state = update(state, host.ref, boost(50));
    state = advanceUntil(state, current => hp(current, second.ref) < 20000, 100);

    const scale = host.parameters.skill.attackScale;
    const firstHP = 20000 - (launchAttack + 50) * scale;
    const secondHP = 20000 - (launchAttack + 150) * scale;
    near(hp(state, first.ref), firstHP);
    near(hp(state, second.ref), secondHP);
    assert.ok(hasEffect(state, second.ref, silence));

    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceUntil(state, current => hp(current, second.ref) < secondHP - 1, 100);
    near(hp(state, first.ref), firstHP - launchAttack * scale);
    near(hp(state, second.ref), secondHP - launchAttack * scale);
});

test("S2 cloud removal during a damage callback cleans contacts and skips later targets", () => {
    const host = podenco();
    const first = enemy(host.state, [3,1], "GROUND", Hooks.empty().set(targetApplied, {
        id: "remove-cloud",
        priority: 0,
        invoke(state, { request }) {
            assert.equal(request.attackType, "BUFF");
            const cloud = projectiles.all(state).find(p => p.definition.id === "projectile_chr_podego_s2");
            return { state: projectiles.remove(state, projectiles.ref(cloud), "ELIMINATED"), value: undefined };
        },
    }));
    const second = enemy(first.state, [3.4,1]);
    let state = activate(second.state, host.ref);
    state = advanceUntil(state, current => hp(current, first.ref) < 20000, 100);
    assert.equal(hp(state, second.ref), 20000);
    assert.ok(!hasEffect(state, first.ref, silence));
    assert.ok(!hasEffect(state, first.ref, sluggish));
    assert.ok(!hasEffect(state, second.ref, silence));
    assert.ok(!projectiles.all(state).some(p => p.definition.id === "projectile_chr_podego_s2"));
});

test("DEC-X increases SP recovery for a present enemy inside its grid range", () => {
    const host = podenco(battle(), { module: moduleX });
    const fringe = spawn(host.state, {
        id: "enemy-device", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        vitality: vitality(1000), presence: {},
        targetable: { ...targetable, category: "DEVICE", hatred: "ROUTE_DISTANCE" },
    }, [4.55, 1]);
    let state = step(fringe.state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);

    state = relocate(state, fringe.ref, [4.49, 1]);
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1.2);

    state = update(state, fringe.ref, disappear());
    state = step(state, []);
    assert.equal(skill.resolveRecoverySpeed(state, host.ref.get(state)), 1);
});
