// Contract: [Content](../../../../../docs/architecture/content.md), [Projectile](../../../../../docs/architecture/projectile.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import { activate, caster, enemy, profile, until } from "../caster-helpers.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { install, forHost } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { step } from "../../../../../dist/core/battle/index.js";

const tables = await loadTables();
const moduleY = { id: "uniequip_002_cammou", level: 3 };

test("Click's coordinated attacks ramp to the module cap, change targets independently of S1 ATK, and reset on switching enemies", () => {
    const parameters = resolve({ ...profile, module: moduleY }, tables);
    assert.deepEqual([parameters.maxScale, parameters.attackSpeed], [1.2, 18]);
    const source = caster(create(parameters));
    assert.equal(
        resolveSpeed(source.ref.get(source.state)),
        parameters.attributes.attackSpeed + 18,
    );
    const first = enemy(source.state, [3, 1]);
    const active = activate(first.state, source.ref);
    const attack = resolveAttack(active.state, source.ref.get(active.state));
    assert.equal(attack, parameters.attributes.attack * 1.8);
    let state = active.state;
    for (const scale of [0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.1, 1.2, 1.2]) {
        state = until(state, (s) => s.events.filter((e) => e.type === "DAMAGE").length === 2);
        assert.deepEqual(
            state.events.filter((e) => e.type === "DAMAGE").map((e) => Math.round(e.amount * 100)),
            [attack, attack * scale].map((n) => Math.round(n * 100)),
        );
        state = step(state, []);
    }
    const second = enemy(state, [2, 1], 1);
    state = until(second.state, (s) =>
        s.events.some((e) => e.type === "DAMAGE" && e.targetUnitId === second.ref.id),
    );
    assert.ok(Math.abs(100000 - second.ref.get(state).vitality.health.hp - attack * 1.2) < 1e-7);
    state = skills.finish(state, active.value);
    assert.equal(resolveAttack(state, source.ref.get(state)), parameters.attributes.attack);
    assert.throws(
        () => resolve({ ...profile, level: 39, module: moduleY }, tables),
        /higher elite/,
    );
});

test("Click's released drone keeps attacking outside range while its caster is stunned and returns at skill end", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(parameters), 7);
    assert.deepEqual(source.ref.get(source.state).range.tiles, parameters.range);
    const first = enemy(source.state, [4, 1]);
    const active = activate(first.state, source.ref);
    assert.deepEqual(source.ref.get(active.state).range.tiles, parameters.skill.range);
    const lock = (s) =>
        projectiles.all(s).find((p) => p.definition.id === "projectile_chr_cammou_funnel_s2");
    let state = until(active.state, (s) => lock(s) !== undefined);
    const drone = lock(state);
    assert.equal(drone.state.target, first.ref);
    state = until(state, (s) => !projectiles.all(s).some((p) => p !== lock(s)));
    state = update(state, first.ref, appear([7, 1]));
    state = install(state, source.ref, stun, {
        source: null,
        scopes: [],
        resistable: true,
        enabled: true,
        expiration: { type: "INFINITE" },
    }).state;
    const hp = first.ref.get(state).vitality.health.hp;
    state = until(state, (s) => first.ref.get(s).vitality.health.hp < hp);
    assert.equal(drone.ref.get(state).state.target, first.ref);
    state = until(state, (s) => forHost(s, first.ref).some((e) => e.definition === stun), 300);
    const stunned = forHost(state, first.ref).find((effect) => effect.definition === stun);
    assert.equal(stunned.resistable, true);
    assert.equal(stunned.expiration.type, "DURATION");
    state = skills.finish(state, active.value);
    assert.deepEqual(source.ref.get(state).range.tiles, parameters.range);
    assert.equal(drone.ref.get(state), undefined);
    const after = first.ref.get(state).vitality.health.hp;
    for (let i = 0; i < 80; i++) state = step(state, []);
    assert.equal(first.ref.get(state).vitality.health.hp, after);
});

test("releasing a previous projectile can end the activation before a replacement is published", () => {
    const source = caster(create(resolve({ ...profile, skillIndex: 1 }, tables)));
    const first = enemy(source.state, [3, 1]);
    const active = activate(first.state, source.ref);
    const lock = (s) =>
        projectiles.all(s).find((p) => p.definition.id === "projectile_chr_cammou_funnel_s2");
    let state = until(active.state, (s) => lock(s) !== undefined);
    const second = enemy(state, [2, 1], 2);
    const execution = (s) => source.ref.get(s).action.actions.get("normal-attack").execution;
    state = until(second.state, (s) => {
        const shot = execution(s);
        return (
            shot !== null &&
            shot.state.round.targets[0] === second.ref &&
            shot.state.clock.nextTrigger === 0 &&
            shot.state.clock.timing.schedule !== null &&
            s.tick >= shot.state.clock.timing.schedule[0].atTick
        );
    });
    const drone = lock(state);
    state = install(
        state,
        null,
        {
            id: "finish-activation-on-projectile-end",
            group: null,
            initialize: () => ({}),
            onEnd: (s) => skills.finish(s, active.value),
        },
        {
            source: null,
            scopes: [drone.ref],
            resistable: false,
            enabled: true,
            expiration: { type: "INFINITE" },
        },
    ).state;
    state = remove(state, first.ref, { reason: "SCRIPT" });
    const nextProjectileId = state.execution.nextProjectileId;
    state = step(state, []);
    assert.equal(active.value.get(state), undefined);
    assert.equal(lock(state), undefined);
    assert.equal(drone.ref.get(state), undefined);
    assert.equal(state.execution.nextProjectileId, nextProjectileId + 1);
});

test("Click's synchronized drone and in-flight body roll independently before damage, retaining control after withdrawal", () => {
    const parameters = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(parameters), 7);
    const victim = enemy(source.state, [3, 1]);
    const impacts = [];
    let state = update(victim.state, victim.ref, setHook(targetFormula, {
        id: "observe-stun", priority: 0,
        invoke(battle, { request }, value) {
            const stuns = forHost(battle, victim.ref).filter(effect => effect.definition === stun).toArray();
            impacts.push([request.source, request.killer, stuns.length, request.applyWay]);
            return { state: battle, value };
        },
    }));
    state = activate(state, source.ref).state;
    const body = s => projectiles.all(s).find(p => p.definition.id === "projectile_chr_cammou_s2");
    const attack = resolveAttack(state, source.ref.get(state));
    const firstDraw = next(state.execution.rngState);
    const secondDraw = next(firstDraw.state);
    assert.ok(firstDraw.value < parameters.skill.stunChance && secondDraw.value < parameters.skill.stunChance);
    state = until(state, s => body(s) !== undefined);
    assert.deepEqual(impacts, [[source.ref, source.ref, 1, "RANGED"]]);
    assert.equal(state.execution.rngState, firstDraw.state);
    const projectile = body(state);
    const hp = victim.ref.get(state).vitality.health.hp;
    assert.ok(Math.abs(100000 - hp - attack * parameters.initialScale) < 1e-8);

    state = remove(state, source.ref, { reason: "RETREAT" });
    assert.equal(source.ref.get(state), undefined);
    state = projectiles.remove(state, projectile.ref, "EXPLICIT");
    assert.deepEqual(impacts, [[source.ref, source.ref, 1, "RANGED"], [null, null, 2, "RANGED"]]);
    assert.equal(state.execution.rngState, secondDraw.state);
    assert.ok(Math.abs(hp - victim.ref.get(state).vitality.health.hp - attack) < 1e-8);
    assert.ok(forHost(state, victim.ref).filter(effect => effect.definition === stun).toArray().every(effect =>
        effect.source === source.ref && effect.resistable && effect.expiration.type === "DURATION"
    ));
});
