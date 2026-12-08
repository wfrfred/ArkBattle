// Contract: [Branch](../../../../../docs/content/operators/defender/juggernaut/branch.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { coldForAlly, stun, tremble, trembleImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as createHoundAttack } from "../../../../../dist/content/enemies/hound/action.js";
import { createMelee as createCrossbowMelee, createRanged as createCrossbowRanged } from "../../../../../dist/content/enemies/crossbowman/action.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { loadTables } from "../../../../../dist/data/load.js";
import { actionCapability } from "../../../../helpers/actions.js";
import { battle } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceTo, near } from "../../../../helpers/scenario.js";

const tables = await loadTables();
const base = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };

const build = overrides => resolve({ ...base, ...overrides }, tables);

function setup(overrides = {}) {
    const config = build(overrides);
    const { state, ref: host } = placeOperator(battle(), create(config), [1, 1]);
    return { state, host, config };
}

function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    return skills.activate(state, skills.ref(host.get(state).skill), null);
}

function timed(duration) {
    return { ...effectInitial, resistable: true, expiration: { type: "DURATION", duration, remaining: duration, rate: [] } };
}

const hp = (state, ref) => ref.get(state).vitality.health.hp;
const defense = (state, host) => vitality.resolveDefense(state, host.get(state));
const maxHp = (state, host) => vitality.resolveMaxHp(host.get(state).definition.vitality, host.get(state).vitality);
const actionRef = (state, host, id) => actions.ref(host.get(state).action.actions.get(id));
const start = (state, host, id) => actions.start(state, actionRef(state, host, id));
const hasExecution = (state, host, id) => actions.hasExecution(state, host, id);
const trembles = (state, host) => effects.forHost(state, host).filter(effect => effect.definition === tremble).toArray();
const wound = (state, host) => damage(state, {
    source: null, target: host, parameters: parameters(hp(state, host) - 1, "TRUE"),
}).state;

const opening = "branch/s2-opening";
const group = "branch/s2-group";

test("Branch S1 binds resistance and DEF to activation without replacing an ordinary attack", () => {
    const { state, host, config } = setup();
    const enemy = target(state, [1, 1]);
    const attacking = step(enemy.state, []);
    const execution = actions.forUnit(attacking, host)[0];
    assert.ok(execution);
    const cold = effects.install(attacking, host, coldForAlly, timed(1000));
    const active = activate(cold.state, host);
    let current = active.state;
    near(defense(current, host), config.attributes.defense * 2.2);
    assert.equal(execution.get(current).lifecycle, "ACTIVE");

    current = advanceTo(current, 22);
    near(hp(current, enemy.ref), 10000);
    current = step(current, []);
    near(hp(current, enemy.ref), 10000 - config.attributes.attack);
    assert.equal(cold.value.get(current).expiration.remaining, 956);
    current = skills.finish(current, active.value);
    near(defense(current, host), config.attributes.defense);
    current = step(current, []);
    assert.equal(cold.value.get(current).expiration.remaining, 955);
});

test("Branch's first aid unlocks at E1 and samples current max HP once at skill end", () => {
    assert.equal(build({ elite: 1, level: 70, skillLevel: 7 }).recoveryRatio, 0.4);
    assert.equal(build({}).recoveryRatio, 0.5);
    for (const [overrides, ratio] of [
        [{ elite: 0, level: 1, skillLevel: 1 }, 0],
        [{ potential: 5 }, 0.6],
    ]) {
        const { state, host, config } = setup(overrides);
        const active = activate(state, host);
        let current = update(active.state, host, vitality.setMaxHpContribution({
            id: "test/max-hp", group: null, value: [modifier({ addition: 1000 })],
        }));
        current = wound(current, host);
        current = advanceTo(current, config.skill.durationTicks);
        near(hp(current, host), 1);
        current = step(current, []);
        near(hp(current, host), 1 + maxHp(current, host) * ratio);
        current = step(current, []);
        near(hp(current, host), 1 + maxHp(current, host) * ratio);
    }
});

test("Branch S2 opens without targets, samples targets at release, and passes cooldown to group attack", () => {
    const { state, host, config } = setup({ skillIndex: 1 });
    const active = activate(state, host);
    let current = step(active.state, []);
    assert.ok(hasExecution(current, host, opening));
    assert.equal(current.events.some(event => isContentEvent(event, attackStarted)), false);
    near(defense(current, host), config.attributes.defense * 1.5);
    near(resolveAttack(current, host.get(current)), config.attributes.attack * 2.5);

    const departing = target(current, [2, 1]);
    current = advanceTo(departing.state, 18);
    current = update(current, departing.ref, appear([4, 1]));
    const late = target(current, [2, 1]);
    const airborne = target(late.state, [1, 1], { layer: { type: "AIR" } });
    current = step(airborne.state, []);
    assert.equal(trembles(current, late.ref).length, 1);
    assert.deepEqual(trembles(current, late.ref)[0].expiration, { type: "DEADLINE", tick: 168 });
    assert.equal(trembles(current, departing.ref).length, 0);
    assert.equal(trembles(current, airborne.ref).length, 0);
    near(hp(current, late.ref), 10000);

    const nearby = target(current, [1.1, 1]);
    const blocked = target(nearby.state, [1.3, 1], { blockable: { volume: 1, restrictions: [] } });
    current = acquire(blocked.state, host, blocked.ref);
    current = advanceTo(current, 48);
    assert.equal(hasExecution(current, host, opening), false);
    assert.equal(hasExecution(current, host, group), false);
    current = step(current, []);
    assert.ok(hasExecution(current, host, group));
    current = advanceTo(current, 73);
    near(hp(current, nearby.ref), 10000 - config.attributes.attack * 2.5);
    near(hp(current, blocked.ref), 10000 - config.attributes.attack * 2.5);
    near(hp(current, late.ref), 10000);

    current = skills.finish(current, active.value);
    assert.equal(hasExecution(current, host, group), false);
    near(defense(current, host), config.attributes.defense);
    near(resolveAttack(current, host.get(current)), config.attributes.attack);
    current = step(current, []);
    assert.ok(hasExecution(current, host, "normal-attack"));
});

test("Branch S2 restrictions before start preserve its opportunity, an interrupted accepted opening consumes it", () => {
    for (const advanced of [false, true]) {
        const { state, host } = setup({ skillIndex: 1 });
        const active = activate(state, host);
        const stunned = effects.install(active.state, host, stun, timed(10));
        let current = step(stunned.state, []);
        assert.equal(hasExecution(current, host, opening), false);
        current = effects.remove(current, stunned.value, "PURIFIED");

        if (advanced) {
            current = step(current, []);
        } else {
            const started = start(current, host, opening);
            assert.ok(started.value);
            current = started.state;
        }
        assert.ok(hasExecution(current, host, opening));
        const execution = actions.forUnit(current, host)[0];
        const interrupted = effects.install(current, host, stun, timed(10));
        assert.equal(execution.get(interrupted.state), undefined);
        current = effects.remove(interrupted.state, interrupted.value, "PURIFIED");
        const enemy = target(current, [1, 1]);
        current = advanceTo(enemy.state, 49);
        assert.equal(hasExecution(current, host, opening), false);
        assert.equal(hasExecution(current, host, group), false);
        current = step(current, []);
        assert.ok(hasExecution(current, host, group));
        assert.equal(trembles(current, enemy.ref).length, 0);
        current = skills.finish(current, active.value);
        current = step(activate(current, host).state, []);
        assert.ok(hasExecution(current, host, opening));
    }
});

test("Branch S2 disarmed_combat interrupts blocked engagement attacks, not other or immune executions", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const release = advanceTo(activate(state, host).state, 17);
    const blockable = { volume: 1, restrictions: [] };
    const houndAction = { ...actionCapability(createHoundAttack()), engagementAttack: "normal-attack" };
    const unblocked = target(release, [1.1, 1], { blockable, action: houndAction });
    const departing = start(acquire(unblocked.state, host, unblocked.ref), unblocked.ref, "normal-attack");
    assert.ok(departing.value);
    const leftBlock = update(departing.state, unblocked.ref, appear([2, 1]));
    const hound = target(leftBlock, [1.1, 1], { blockable, action: houndAction });
    const crossbow = target(hound.state, [1.3, 1], {
        blockable,
        action: { ...actionCapability(createCrossbowMelee(), createCrossbowRanged(5)), engagementAttack: "melee" },
    });
    const immune = target(crossbow.state, [1.4, 1], { blockable, action: houndAction });
    let current = acquire(immune.state, host, hound.ref);
    current = acquire(current, host, immune.ref);
    const ordinary = start(current, hound.ref, "normal-attack");
    const ranged = start(ordinary.state, crossbow.ref, "ranged");
    const blockedImmune = start(ranged.state, immune.ref, "normal-attack");
    for (const round of [ordinary, ranged, blockedImmune]) assert.ok(round.value);
    current = effects.install(blockedImmune.state, immune.ref, trembleImmunity, effectInitial).state;
    current = acquire(current, host, crossbow.ref);
    current = advanceTo(current, 19);
    assert.equal(ordinary.value.get(current), undefined);
    assert.equal(departing.value.get(current).lifecycle, "ACTIVE");
    assert.equal(ranged.value.get(current).lifecycle, "ACTIVE");
    assert.equal(blockedImmune.value.get(current).lifecycle, "ACTIVE");
});

test("Branch S2 interruption depends on engagement identity rather than melee/ranged output", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const release = advanceTo(activate(state, host).state, 17);
    const blockable = { volume: 1, restrictions: [] };
    const enemyAction = actionCapability(createCrossbowMelee(), createCrossbowRanged(5));
    const rangedEngagement = target(release, [1.1, 1], {
        blockable, action: { ...enemyAction, engagementAttack: "ranged" },
    });
    const unbound = target(rangedEngagement.state, [1.3, 1], { blockable, action: enemyAction });
    let current = acquire(unbound.state, host, rangedEngagement.ref);
    current = acquire(current, host, unbound.ref);
    const ranged = start(current, rangedEngagement.ref, "ranged");
    const melee = start(ranged.state, rangedEngagement.ref, "melee");
    const unboundMelee = start(melee.state, unbound.ref, "melee");
    for (const round of [ranged, melee, unboundMelee]) assert.ok(round.value);
    current = advanceTo(unboundMelee.state, 19);
    assert.equal(ranged.value.get(current), undefined);
    assert.equal(melee.value.get(current).lifecycle, "ACTIVE");
    assert.equal(unboundMelee.value.get(current).lifecycle, "ACTIVE");
});

test("Branch S2 passes interruption recovery to the group attack and cannot replay its opening", () => {
    const { state, host } = setup({ skillIndex: 1 });
    const enemy = target(state, [1, 1]);
    let current = update(enemy.state, host, setHook(actions.beforeRelease, {
        id: "test/interrupt-opening", priority: 0,
        invoke: state => ({ state, value: { type: "INTERRUPT", recoveryTicks: 60 } }),
    }));
    current = advanceTo(activate(current, host).state, 78);
    assert.equal(trembles(current, enemy.ref).length, 0);
    assert.equal(hasExecution(current, host, opening), false);
    assert.equal(hasExecution(current, host, group), false);
    current = step(current, []);
    assert.ok(hasExecution(current, host, group));
});

test("Branch S2 group still damages one target with zero effective block capacity", () => {
    const { state, host, config } = setup({ skillIndex: 1 });
    const first = target(state, [1, 1]);
    const second = target(first.state, [1.2, 1]);
    let current = update(activate(second.state, host).state, host, blocker.setCapacityContribution({
        id: "test/zero-block", group: null, value: [{ type: "ZERO" }],
    }));
    current = advanceTo(current, 73);
    near(hp(current, first.ref) + hp(current, second.ref), 20000 - config.attributes.attack * 2.5);
});

test("Branch UNY-X upgrades grant independent skill DEF and increased end recovery", () => {
    const module = level => ({ id: "uniequip_002_branch", level });
    assert.equal(build({ module: module(1) }).moduleDefense, null);
    assert.equal(build({ module: module(1) }).recoveryRatio, 0.5);
    near(build({ module: module(2) }).moduleDefense, 0.15);
    near(build({ module: module(2) }).recoveryRatio, 0.6);
    near(build({ module: module(3) }).recoveryRatio, 0.7);

    const { state, host, config } = setup({ module: module(3), skillIndex: 1, potential: 5 });
    const active = activate(state, host);
    near(defense(active.state, host), config.attributes.defense * (1 + config.skill.defense + 0.18));
    const current = skills.finish(wound(active.state, host), active.value);
    near(defense(current, host), config.attributes.defense);
    near(hp(current, host), 1 + maxHp(current, host) * 0.8);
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
    near(defense(current, host), config.attributes.defense * (1 + config.skill.defense + config.moduleDefense));
});
