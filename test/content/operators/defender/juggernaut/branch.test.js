// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create, createCard } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { coldForAlly, stun, tremble, trembleImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { healFree } from "../../../../../dist/core/effects/protection.js";
import { isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as createHoundAttack } from "../../../../../dist/content/enemies/hound/action.js";
import { createMelee as createCrossbowMelee, createRanged as createCrossbowRanged } from "../../../../../dist/content/enemies/crossbowman/action.js";
import { actionCapability } from "../../../../helpers/actions.js";
import { fix, receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { unit } from "../../../../helpers/action-fixture.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { loadTables } from "../../../../../dist/data/load.js";
const tables = await loadTables();

const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const build = overrides => resolve({ ...base, ...overrides }, tables);

function setup(overrides = {}) {
    const config = build(overrides);
    const { state, ref: host } = spawn(fixtureBattle(), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" },
        facing: { direction: "RIGHT" },
    });
    return { state, host, config };
}

function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null);
}

function tick(state, host) {
    const current = effects.advance({ ...state, tick: state.tick + 1 });
    return skills.advance(current, host);
}

function timed(ticks, resistable) {
    return {
        ...effectInitial, resistable,
        expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] },
    };
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
}

test("Branch resolves both skills, unlocked talents and module X", () => {
    const e0 = build({ elite: 0, level: 1, skillLevel: 1 });
    assert.equal(e0.recoveryRatio, null);
    assert.equal(e0.skill.sp.initial, 4);
    assert.equal(e0.skill.cost, 20);
    assert.equal(e0.skill.defense, 0.6);
    assert.equal(build({ elite: 1, level: 70, skillLevel: 7 }).recoveryRatio, 0.4);
    assert.equal(build({ elite: 1, level: 70, skillLevel: 7, potential: 5 }).recoveryRatio, 0.5);
    assert.equal(build({}).recoveryRatio, 0.5);
    assert.equal(build({ potential: 5 }).recoveryRatio, 0.6);
    assert.deepEqual(build({}).skill.sp.recovery, { type: "HIT", amount: 1 });
    assert.equal(build({}).skill.durationTicks, 360);
    assert.equal(build({}).skill.defense, 1.2);
    assert.equal(build({}).skill.resistanceRatio, 0.5);
    const s2 = build({ skillIndex: 1 });
    assert.equal(s2.skill.type, "S2");
    assert.equal(s2.skill.sp.initial, 5);
    assert.equal(s2.skill.cost, 18);
    assert.equal(s2.skill.durationTicks, 450);
    assert.equal(s2.skill.attack, 1.5);
    assert.equal(s2.skill.defense, 0.5);
    assert.equal(s2.skill.trembleTicks, 150);
    assert.equal(s2.skill.range.length, 9);
    assert.deepEqual(s2.skill.sp.recovery, { type: "TIME" });
    assert.throws(() => build({ elite: 0, level: 1, skillLevel: 1, skillIndex: 1 }), /locked/);
    assert.throws(() => build({ module: { id: "uniequip_003_branch", level: 3 } }), /unsupported module/);
    assert.equal(createCard(build({})).policy, "UNIQUE");
});

test("Branch S1 scales existing and newly applied resistable durations only while the skill runs", () => {
    const { state, host, config } = setup();
    const old = effects.install(state, host, coldForAlly, timed(1000, true));
    const fixed = effects.install(old.state, host, {
        id: "fixture/fixed", group: null, initialize: () => ({}),
    }, timed(1000, false));
    let current = tick(fixed.state, host);
    assert.equal(old.value.get(current).expiration.remaining, 999);
    const ready = activate(current, host);
    assert.notEqual(ready.value, null);
    current = ready.state;
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense * 2.2);

    const provider = effects.forHost(current, host).find(effect => effect.definition.id === "status/resistance");
    assert.equal(provider.componentOf, null);
    assert.equal(provider.resistable, false);
    assert.deepEqual(provider.expiration, { type: "INFINITE" });
    assert.ok(current.lifetime.nodes.get(effects.ref(provider)).dependencies.includes(ready.value));

    const late = effects.install(current, host, stun, timed(1000, true));
    current = tick(late.state, host);
    assert.equal(old.value.get(current).expiration.remaining, 997);
    assert.equal(late.value.get(current).expiration.remaining, 998);
    assert.equal(fixed.value.get(current).expiration.remaining, 998);
    for (let i = 1; i < 360; i++) current = tick(current, host);

    assert.equal(ready.value.get(current), undefined);
    assert.equal(effects.ref(provider).get(current), undefined);
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense);
    assert.equal(old.value.get(current).expiration.remaining, 279);
    assert.equal(late.value.get(current).expiration.remaining, 280);
    current = tick(current, host);
    assert.equal(old.value.get(current).expiration.remaining, 278);
    assert.equal(late.value.get(current).expiration.remaining, 279);
    assert.equal(fixed.value.get(current).expiration.remaining, 638);
});

test("Branch's first aid heals on skill end using current max HP, only once and after unlock", () => {
    for (const overrides of [{}, { potential: 5 }, { elite: 0, level: 1, skillLevel: 1 }]) {
        const { state, host, config } = setup(overrides);
        assert.ok(effects.forHost(state, host).some(effect => effect.definition === healFree));
        const wounded = damage(state, {
            source: null, target: host, parameters: parameters(1000, "TRUE"),
        }).state;
        assert.equal(host.get(wounded).skill.sp.value, config.skill.sp.initial + 1);
        const activated = activate(wounded, host);
        assert.notEqual(activated.value, null);
        let current = activated.state;
        current = update(current, host, vitality.setMaxHpContribution({
            id: "test/max-hp", group: null, value: [modifier({ addition: 1000 })],
        }));
        const owner = host.get(current);
        const maxHp = vitality.resolveMaxHp(owner.definition.vitality, owner.vitality);
        // Ensure the end heal isn't capped: leave exactly 1 HP while the skill is active.
        current = damage(current, {
            source: null, target: host, parameters: parameters(owner.vitality.health.hp - 1, "TRUE"),
        }).state;
        near(host.get(current).vitality.health.hp, 1);
        current = skills.advance({ ...current, tick: config.skill.durationTicks - 1 }, host);
        near(host.get(current).vitality.health.hp, 1);
        current = skills.advance({ ...current, tick: config.skill.durationTicks }, host);
        const expected = 1 + maxHp * (config.recoveryRatio ?? 0);
        near(host.get(current).vitality.health.hp, expected);
        current = skills.advance({ ...current, tick: config.skill.durationTicks + 1 }, host);
        near(host.get(current).vitality.health.hp, expected);
    }
});

test("Branch S1 preserves the ordinary melee execution and its authored release", () => {
    const { state, host, config } = setup();
    const enemy = spawn(state, unit(1, { hp: 10000, blockable: { volume: 1, restrictions: [] } }).definition, [0.9, 0.5]);
    let current = acquire(enemy.state, host, enemy.ref);
    const attack = actions.ref(host.get(current).action.actions.get("normal-attack"));
    const started = actions.start(current, attack);
    assert.notEqual(started.value, null);
    current = started.state;
    const activated = activate(current, host);
    assert.notEqual(activated.value, null);
    current = activated.state;
    assert.equal(started.value.get(current).lifecycle, "ACTIVE");
    for (let tick = 0; tick <= 21; tick++) current = actions.advance({ ...current, tick }, started.value);
    near(enemy.ref.get(current).vitality.health.hp, 10000);
    current = actions.advance({ ...current, tick: 22 }, started.value);
    near(enemy.ref.get(current).vitality.health.hp, 10000 - config.attributes.attack);
});

function selected(state, host) {
    const self = host.get(state);
    return self.definition.action.select(state, self).value;
}

function start(state, host, id) {
    return actions.start(state, actions.ref(host.get(state).action.actions.get(id)));
}

function advance(state, execution, until) {
    for (let tick = state.tick; tick <= until; tick++) {
        state = actions.advance({ ...state, tick }, execution);
    }
    return state;
}

function target(state, position, extra = {}) {
    return spawn(state, unit(1, {
        hp: 10000, blockable: { volume: 1, restrictions: [] }, ...extra,
    }).definition, position);
}

const opening = "branch/s2-opening";
const group = "branch/s2-group";
const trembles = (battle, target) => effects.forHost(battle, target).filter(e => e.definition === tremble).toArray();

test("Branch S2 opens without any target, selects on release, then shares its cooldown with the loop", () => {
    const { state, host, config } = setup({ skillIndex: 1 });
    const active = activate(state, host);
    let current = active.state;
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense * 1.5);
    near(resolveAttack(current, host.get(current)), config.attributes.attack * 2.5);
    assert.deepEqual(selected(current, host), [opening]);
    const round = start(current, host, opening);
    assert.notEqual(round.value, null);
    assert.equal(Object.hasOwn(round.value.get(round.state).state, "targets"), false);
    current = advance(round.state, round.value, 1);
    assert.equal(current.events.some(event => isContentEvent(event, attackStarted)), false);
    const departing = target(current, [1.5, 0.5]);
    current = advance(departing.state, round.value, 17);
    current = update(current, departing.ref, appear([2.5, 0.5]));

    // The opening started with an empty battlefield. The enemy enters before release.
    const late = target(current, [1.5, 0.5]);
    const outside = target(late.state, [2.5, 0.5]);
    const airborne = target(outside.state, [0.5, 0.5], { layer: { type: "AIR" } });
    current = airborne.state;
    assert.equal(trembles(current, late.ref).length, 0);
    current = advance(current, round.value, 18);
    assert.equal(trembles(current, late.ref).length, 1);
    assert.deepEqual(trembles(current, late.ref)[0].expiration, { type: "DEADLINE", tick: 168 });
    assert.equal(trembles(current, outside.ref).length, 0);
    assert.equal(trembles(current, departing.ref).length, 0);
    assert.equal(trembles(current, airborne.ref).length, 0);
    near(late.ref.get(current).vitality.health.hp, 10000);

    current = advance(current, round.value, 30);
    assert.equal(round.value.get(current), undefined);
    assert.deepEqual(selected(current, host), [group]);
    const nearby = target(current, [0.6, 0.5]);
    const blocked = target(nearby.state, [0.8, 0.5]);
    current = acquire(blocked.state, host, blocked.ref);
    assert.equal(start({ ...current, tick: 47 }, host, group).value, null);
    const loop = start({ ...current, tick: 48 }, host, group);
    assert.notEqual(loop.value, null);
    current = advance(loop.state, loop.value, 71);
    near(nearby.ref.get(current).vitality.health.hp, 10000);
    current = advance(current, loop.value, 72);
    near(nearby.ref.get(current).vitality.health.hp, 10000 - config.attributes.attack * 2.5);
    near(blocked.ref.get(current).vitality.health.hp, 10000 - config.attributes.attack * 2.5);
    near(outside.ref.get(current).vitality.health.hp, 10000);

    current = skills.finish(current, active.value);
    assert.equal(loop.value.get(current), undefined);
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense);
    near(resolveAttack(current, host.get(current)), config.attributes.attack);
    assert.deepEqual(selected(current, host), ["normal-attack"]);
    assert.equal(host.get(current).action.actions.get("normal-attack").cooldown.readyAtTick, current.tick);
});

test("Branch S2 interruption consumes the opener; restrictions before start do not", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const enemy = target(state, [0.6, 0.5]);
    const active = activate(enemy.state, host);
    const stunned = effects.install(active.state, host, stun, timed(10, true));
    assert.equal(start(stunned.state, host, opening).value, null);
    let current = effects.remove(stunned.state, stunned.value, "PURIFIED");
    assert.deepEqual(selected(current, host), [opening]);
    const round = start(current, host, opening);
    current = advance(round.state, round.value, 5);
    const stopped = effects.install(current, host, stun, timed(10, true));
    current = stopped.state;
    assert.equal(round.value.get(current), undefined);
    assert.equal(trembles(current, enemy.ref).length, 0);
    current = effects.remove(current, stopped.value, "PURIFIED");
    assert.deepEqual(selected(current, host), [group]);
    assert.equal(start({ ...current, tick: 47 }, host, group).value, null);
    assert.notEqual(start({ ...current, tick: 48 }, host, group).value, null);
    current = skills.finish(current, active.value);
    current = activate(current, host).state;
    assert.deepEqual(selected(current, host), [opening]);
    assert.notEqual(start(current, host, opening).value, null);
});

test("Branch S2 disarmed_combat interrupts only blocked enemy Combat, not ranged or immune actions", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const hound = target(state, [0.6, 0.5], { action: { ...actionCapability(createHoundAttack()), engagementAttack: "normal-attack" } });
    const crossbow = target(hound.state, [0.8, 0.5], {
        action: { ...actionCapability(createCrossbowMelee(), createCrossbowRanged(5)), engagementAttack: "melee" },
    });
    const immune = target(crossbow.state, [0.9, 0.5], { action: { ...actionCapability(createHoundAttack()), engagementAttack: "normal-attack" } });
    let current = acquire(immune.state, host, hound.ref);
    current = acquire(current, host, immune.ref);
    const ordinary = start(current, hound.ref, "normal-attack");
    const ranged = start(ordinary.state, crossbow.ref, "ranged");
    const blockedImmune = start(ranged.state, immune.ref, "normal-attack");
    for (const round of [ordinary, ranged, blockedImmune]) assert.notEqual(round.value, null);
    current = effects.install(blockedImmune.state, immune.ref, trembleImmunity, effectInitial).state;
    // Already executing ranged attack when it becomes blocked.
    current = acquire(current, host, crossbow.ref);
    const active = activate(current, host);
    const round = start(active.state, host, opening);
    current = advance(round.state, round.value, 18);
    assert.equal(ordinary.value.get(current), undefined);
    assert.equal(ranged.value.get(current).lifecycle, "ACTIVE");
    assert.equal(blockedImmune.value.get(current).lifecycle, "ACTIVE");
    assert.equal(trembles(current, hound.ref)[0].lifecycle, "ACTIVE");
    assert.equal(trembles(current, crossbow.ref)[0].lifecycle, "ACTIVE");
    assert.equal(trembles(current, immune.ref)[0].lifecycle, "INACTIVE");
    assert.equal(actions.canStart(current, actions.ref(hound.ref.get(current).action.actions.get("normal-attack"))), false);
    current = effects.advance({ ...current, tick: 168 });
    assert.equal(trembles(current, hound.ref).length, 0);
    assert.equal(actions.canStart(current, actions.ref(hound.ref.get(current).action.actions.get("normal-attack"))), true);
});

test("Branch S2 uses the engagement binding even for ranged output, and leaves unbound melee executions intact", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const actionsForEnemy = [createCrossbowMelee(), createCrossbowRanged(5)];
    const rangedEngagement = target(state, [0.6, 0.5], {
        action: { ...actionCapability(...actionsForEnemy), engagementAttack: "ranged" },
    });
    const unbound = target(rangedEngagement.state, [0.8, 0.5], {
        action: actionCapability(...actionsForEnemy),
    });
    let current = acquire(unbound.state, host, rangedEngagement.ref);
    current = acquire(current, host, unbound.ref);
    const ranged = start(current, rangedEngagement.ref, "ranged");
    const melee = start(ranged.state, rangedEngagement.ref, "melee");
    const unboundMelee = start(melee.state, unbound.ref, "melee");
    for (const round of [ranged, melee, unboundMelee]) assert.notEqual(round.value, null);
    const active = activate(unboundMelee.state, host);
    const round = start(active.state, host, opening);
    current = advance(round.state, round.value, 18);
    assert.equal(ranged.value.get(current), undefined);
    assert.equal(melee.value.get(current).lifecycle, "ACTIVE");
    assert.equal(unboundMelee.value.get(current).lifecycle, "ACTIVE");
});

test("Branch UNY-X has stage-specific growth, independent skill DEF and end recovery, and only reduces blocked-source damage", () => {
    const basic = build({});
    for (const [level, hp, def, hidden, ratio] of [
        [1, 210, 35, 0, 0.5], [2, 300, 53, 0.15, 0.6], [3, 385, 68, 0.18, 0.7],
    ]) {
        for (const skillIndex of [0, 1]) {
            const module = { id: "uniequip_002_branch", level };
            const { state, host, config } = setup({ module, skillIndex });
            near(config.attributes.maxHp, basic.attributes.maxHp + hp);
            near(config.attributes.defense, basic.attributes.defense + def);
            near(config.moduleDefense ?? 0, hidden);
            near(config.recoveryRatio, ratio);
            near(build({ module, potential: 5 }).recoveryRatio, ratio + 0.1);
            const enemy = target(state, [0.6, 0.5]);
            const another = target(enemy.state, [0.7, 0.5]);
            let current = acquire(another.state, host, enemy.ref);
            const health = host.get(current).vitality.health.hp;
            for (const [source, expected] of [[enemy.ref, 85], [another.ref, 100], [null, 100]]) {
                const before = host.get(current).vitality.health.hp;
                current = damage(current, { source, target: host, parameters: parameters(100, "TRUE") }).state;
                near(before - host.get(current).vitality.health.hp, expected);
            }
            current = damage(current, { source: enemy.ref, target: host, nature: "LOSS", parameters: parameters(100, "TRUE") }).state;
            near(host.get(current).vitality.health.hp, health - 385);
            const fixed = update(current, host, setHook(receiving, {
                id: "test/fix", priority: 95,
                invoke: (state, context, pending) => ({ state, value: fix(pending) }),
            }));
            const fixedDamage = damage(fixed, {
                source: enemy.ref, target: host, parameters: parameters(100, "TRUE"),
            }).state;
            near(host.get(fixedDamage).vitality.health.hp, health - 485);
            const active = activate(current, host);
            current = active.state;
            near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense * (1 + config.skill.defense + hidden));
            current = damage(current, {
                source: null, target: host, parameters: parameters(host.get(current).vitality.health.hp - 1, "TRUE"),
            }).state;
            current = skills.finish(current, active.value);
            near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense);
            near(host.get(current).vitality.health.hp, 1 + config.attributes.maxHp * ratio);
        }
    }
});

test("Branch S2 release interruption honors extra recovery and cannot replay the opening", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const enemy = target(state, [0.6, 0.5]);
    let current = update(enemy.state, host, setHook(actions.beforeRelease, {
        id: "test/interrupt-opening", priority: 0,
        invoke: state => ({ state, value: { type: "INTERRUPT", recoveryTicks: 60 } }),
    }));
    const active = activate(current, host);
    const round = start(active.state, host, opening);
    current = advance(round.state, round.value, 18);
    assert.equal(round.value.get(current), undefined);
    assert.equal(trembles(current, enemy.ref).length, 0);
    assert.deepEqual(selected(current, host), [group]);
    assert.equal(host.get(current).action.actions.get(group).cooldown.readyAtTick, 78);
    assert.equal(start({ ...current, tick: 77 }, host, group).value, null);
    assert.notEqual(start({ ...current, tick: 78 }, host, group).value, null);
});

test("Branch S2 group still selects one target with zero effective block capacity", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const first = target(state, [0.6, 0.5]);
    const second = target(first.state, [0.7, 0.5]);
    let current = activate(second.state, host).state;
    const round = start(current, host, opening);
    current = advance(round.state, round.value, 30);
    current = update(current, host, blocker.setCapacityContribution({
        id: "test/zero-block", group: null, value: [{ type: "ZERO" }],
    }));
    const loop = start({ ...current, tick: 48 }, host, group);
    assert.notEqual(loop.value, null);
    assert.equal(loop.value.get(loop.state).state.round.targets.length, 1);
});

test("an accepted unadvanced opening execution consumes its activation's opportunity even if immediately interrupted", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const active = activate(state, host);
    const started = start(active.state, host, opening);
    assert.ok(started.value);
    const interrupted = effects.install(started.state, host, stun, timed(10, true));
    assert.equal(started.value.get(interrupted.state), undefined);
    const current = effects.remove(interrupted.state, interrupted.value);
    assert.deepEqual(selected(current, host), [group]);
});

test("a nested skill activation during activationEnded retains the new module defense contribution", () => {
    const { state, host, config } = setup({ module: { id: "uniequip_002_branch", level: 2 } });
    const active = activate(state, host);
    const hooked = update(active.state, host, setHook(skills.activationEnded, {
        id: "test/reactivate", priority: 10,
        invoke(current) {
            return { state: activate(current, host).state, value: undefined };
        },
    }));
    const current = skills.finish(hooked, active.value);
    assert.equal(host.get(current).skill.activation.lifecycle, "ACTIVE");
    near(vitality.resolveDefense(current, host.get(current)), config.attributes.defense * (1 + config.skill.defense + config.moduleDefense));
});
