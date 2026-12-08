// Contract: [Content](../../../../../docs/architecture/content.md), [Elemental](../../../../../docs/architecture/elemental.md), [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/defender/primal-protector/caleido/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/defender/primal-protector/caleido/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as hp from "../../../../../dist/core/battle/resource/hp/decrease.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as elemental from "../../../../../dist/core/unit/capability/elemental/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveMaxHp, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { update, setHook, removeHook, remove, ref } from "../../../../../dist/core/unit/index.js";
import { attribute, elemental as elementalFixture } from "../../../../helpers/attribute.js";
import { unit } from "../../../../helpers/action-fixture.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";

const tables = await loadTables();
const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_caledo", level: 3 };

function setup(overrides = {}) {
    const config = resolve({ ...profile, ...overrides }, tables);
    return {
        ...spawn(battle(), create(config), [2,1], {
            occupancy: { tile: [2,1], direction: "RIGHT" }, facing: { direction: "RIGHT" },
        }),
        config,
    };
}

function enemy(state, position, options = {}) {
    return spawn(state, unit(1, {
        hp: 10000,
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        blockable: { volume: 1, restrictions: [] },
        elemental: { ...elementalFixture(enemyBursts), maxEp: attribute(2000, 1) },
        ...options,
    }).definition, position);
}

function injure(state, host, type, power, source = null) {
    const request = { source, target: host, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: { type, power } };
    return ep.applyDamage(request, ep.calculateDamage(state, request, null), null);
}

function incoming(state, host, power, type = "ARTS") {
    return damage(state, { source: null, target: host, parameters: parameters(power, type) });
}

function activate(state, host) {
    state = skills.modify(state, host, 100, false).state;
    const result = skills.activate(state, skills.ref(host.get(state).skill), null);
    assert.ok(result.value);
    return result.state;
}

function maxHp(state, host) {
    const self = host.get(state);
    return resolveMaxHp(self.definition.vitality, self.vitality);
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} should equal ${expected}`);
}

function advance(state, ticks) {
    for (let i = 0; i < ticks; i++) state = step(state, []);
    return state;
}

function nextAttack(state) {
    for (let i = 0; i < 100; i++) {
        state = step(state, []);
        if (state.events.some(event => event.type === "ACTION_RELEASED")) return state;
    }
    assert.fail("Caleido did not release an attack");
}

test("Caleido resolves skill, talent, potential and module boundaries from the game tables", () => {
    const build = overrides => resolve({ ...profile, ...overrides }, tables);
    const e0 = build({ elite: 0, level: 1, skillIndex: 0, skillLevel: 1, trust: 0 });
    assert.equal(e0.attributes.maxHp, 1440);
    assert.equal(e0.talent, null);
    assert.equal(e0.skill.sp.recovery.type, "HIT");
    assert.equal(e0.skill.cost, 7);
    assert.equal(e0.skill.attackScale, 1.9);
    assert.equal(e0.skill.maniaRatio, 0.5);
    assert.throws(() => build({ elite: 0, level: 50, skillLevel: 4 }), /locked/);
    assert.throws(() => build({ elite: 1, level: 70, skillLevel: 8 }), /higher elite/);
    const e1 = build({ elite: 1, level: 1, skillLevel: 4, potential: 5 });
    assert.equal(e1.talent.recoveryRatio, 0.02);
    assert.equal(e1.talent.maniaRecoveryRatio, 0.05);
    assert.equal(build({ potential: 4 }).talent.maniaRecoveryRatio, 0.06);
    assert.equal(build({ potential: 5 }).talent.maniaRecoveryRatio, 0.08);
    for (const [level, maxHp] of [[1, 0], [2, 0.05], [3, 0.1]]) {
        const p = build({ potential: 5, module: { ...moduleX, level } });
        assert.equal(p.blockedElementalScale, 1.15);
        assert.equal(p.talent.maxHp, maxHp);
        assert.equal(p.talent.maniaRecoveryRatio, 0.08);
    }
    assert.throws(() => build({ module: moduleX, trust: 99 }), /trust/);
    assert.throws(() => build({ module: moduleX, level: 49 }));
    assert.throws(() => build({ module: { id: "uniequip_001_caledo", level: 1 } }), /unsupported/);
    const s2 = build({});
    assert.equal(s2.skill.sp.recovery.type, "TIME");
    assert.equal(s2.skill.sp.initial, 35);
    assert.equal(s2.skill.durationTicks, 1050);
    assert.equal(s2.attributes.attack, 625);
    assert.equal(createCard(s2).supply.cooldown, 2100);
});

test("S1 uses HIT recovery and one attack slot, selects blocked targets first and applies unscaled ATK-based EP before HP", () => {
    const { state: initial, ref: host, config } = setup({ skillIndex: 0 });
    const first = enemy(initial, [2,1.2]);
    const second = enemy(first.state, [1.5,1]);
    const other = enemy(second.state, [2.2,1]);
    const fourth = enemy(other.state, [2.4,1]);
    let state = blocking.acquire(fourth.state, host, second.ref);
    state = blocking.acquire(state, host, first.ref);
    assert.equal(blocking.blocked(state, host).length, 2);

    // In the otherwise identical uncharged state, one target is selected.
    const ordinary = step(state, []);
    assert.deepEqual(host.get(ordinary).action.actions.get("normal-attack").execution.state.round.targets, [second.ref]);

    for (let i = 0; i < config.skill.cost; i++) state = incoming(state, host, 10, "TRUE").state;
    assert.equal(host.get(state).skill.sp.value, 3);
    state = step(state, []);
    const execution = host.get(state).action.actions.get("normal-attack").execution;
    assert.deepEqual(execution.state.round.targets, [second.ref, first.ref, other.ref]);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.ok(host.get(state).skill.activation);

    state = nextAttack(state);
    for (const target of [first.ref, second.ref, other.ref]) {
        const hits = state.events.filter(event => event.targetUnitId === target.id && ["ELEMENTAL_INJURY", "DAMAGE"].includes(event.type));
        assert.deepEqual(hits.map(event => event.type), ["ELEMENTAL_INJURY", "DAMAGE"]);
        near(hits[0].amount, config.attributes.attack * 0.5);
        near(hits[1].amount, config.attributes.attack * 2.9);
    }
    assert.equal(fourth.ref.get(state).vitality.health.hp, 10000);
    state = incoming(state, host, 10, "TRUE").state;
    assert.equal(host.get(state).skill.sp.value, 0);
    state = advance(state, 40);
    assert.equal(host.get(state).skill.activation, null);
    state = incoming(state, host, 10, "TRUE").state;
    assert.equal(host.get(state).skill.sp.value, 1);
});

test("S1 does not spend a ready skill while it has no target; target loss during an execution does not refund it", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0 });
    let state = skills.modify(initial, host, 3, false).state;
    state = advance(state, 5);
    assert.equal(host.get(state).skill.sp.value, 3);
    const target = enemy(state, [2,1]);
    state = step(target.state, []);
    assert.ok(host.get(state).skill.activation);
    state = remove(state, target.ref, { reason: "RETREAT" });
    state = advance(state, 50);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(host.get(state).skill.sp.value, 0);
});

test("S2 cancels a plain swing, applies additive MaxHP and ATK, then strikes three targets after start and restores its ordinary attack", () => {
    const { state: initial, ref: host, config } = setup({ module: moduleX });
    const first = enemy(initial, [2,1.2]);
    const second = enemy(first.state, [2.2,1.2]);
    const third = enemy(second.state, [2.2,1.3]);
    let state = incoming(third.state, host, 500, "TRUE").state;
    const hpRatio = host.get(state).vitality.health.hp / maxHp(state, host);
    state = step(state, []);
    const plain = ref(host.get(state).action.actions.get("normal-attack").execution);

    state = activate(state, host);
    assert.equal(plain.get(state), undefined);
    near(maxHp(state, host), config.attributes.maxHp * 2.1);
    near(host.get(state).vitality.health.hp / maxHp(state, host), hpRatio);
    near(resolveAttack(state, host.get(state)), config.attributes.attack * 2.2);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);
    state = advance(state, 15);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);

    state = nextAttack(state);
    const attacks = state.events.filter(event => event.type === "DAMAGE");
    assert.equal(attacks.length, 3);
    for (const hit of attacks) near(hit.amount, config.attributes.attack * 2.2);
    const injuries = state.events.filter(event => event.type === "ELEMENTAL_INJURY");
    assert.equal(injuries.length, 3);
    const blockingNow = blocking.blocked(state, host).length > 0;
    for (const hit of injuries) near(hit.amount, config.attributes.attack * 2.2 * 0.25 * (blockingNow ? 1.15 : 1));

    const enhanced = ref(host.get(state).action.actions.get("normal-attack").execution);
    state = skills.finish(state, skills.ref(host.get(state).skill.activation));
    assert.equal(enhanced.get(state), undefined);
    near(maxHp(state, host), config.attributes.maxHp * 1.1);
    near(resolveAttack(state, host.get(state)), config.attributes.attack);
    state = nextAttack(state);
    assert.equal(state.events.filter(event => event.type === "DAMAGE").length, 1);
    assert.equal(state.events.filter(event => event.type === "ELEMENTAL_INJURY").length, 0);
});

test("S2 conversion samples current pre-reduction damage and is cancelled only by earlier blockers", () => {
    const { state: initial, ref: host } = setup();
    let state = activate(initial, host);
    state = update(state, host, setHook(hp.receiving, {
        id: "earlier-reduction", priority: 10,
        invoke: (battle, _, pending) => ({
            state: battle,
            value: pending.type === "NORMAL" ? { ...pending, amount: pending.amount * 0.5 } : pending,
        }),
    }));
    const initialHp = host.get(state).vitality.health.hp;
    const received = incoming(state, host, 1000);
    state = received.state;
    // 1000 ARTS * (1 - 0.10 RES) * 0.5 = 450; conversion sees 450 before subtracting its 30%.
    near(received.value.received.amount, 315);
    near(host.get(state).vitality.health.hp, initialHp - 315);
    near(host.get(state).elemental.ep.MANIA, 1000 - 67.5);

    state = install(state, host, blockOnce(100), effectInitial).state;
    const beforeShield = host.get(state).elemental.ep.MANIA;
    const earlier = incoming(state, host, 1000);
    assert.equal(earlier.value.type, "CANCELLED");
    near(host.get(earlier.state).elemental.ep.MANIA, beforeShield);
    state = install(earlier.state, host, blockOnce(-100), effectInitial).state;
    const later = incoming(state, host, 1000);
    assert.equal(later.value.type, "CANCELLED");
    near(host.get(later.state).elemental.ep.MANIA, beforeShield - 67.5);
    near(host.get(later.state).vitality.health.hp, initialHp - 315);
    state = later.state;

    // A later receiver may absorb the entire remaining HP work value; the
    // synchronously committed EP injury is not rolled back.
    state = update(state, host, setHook(hp.receiving, {
        id: "later-absorption", priority: -100,
        invoke: (battle, _, pending) => ({
            state: battle,
            value: pending.type === "NORMAL" ? { ...pending, amount: 0 } : pending,
        }),
    }));
    const absorbed = incoming(state, host, 1000);
    assert.equal(absorbed.value.received.amount, 0);
    near(host.get(absorbed.state).elemental.ep.MANIA, beforeShield - 135);
    near(host.get(absorbed.state).vitality.health.hp, initialHp - 315);
    state = update(absorbed.state, host, removeHook(hp.receiving, "later-absorption"));

    const mania = host.get(state).elemental.ep.MANIA;
    for (const type of ["TRUE", "ELEMENTAL"]) {
        const unconverted = incoming(state, host, 100, type);
        state = unconverted.state;
        near(unconverted.value.received.amount, 50);
        near(host.get(state).elemental.ep.MANIA, mania);
    }
    state = skills.finish(state, skills.ref(host.get(state).skill.activation));
    state = incoming(state, host, 1000).state;
    near(host.get(state).elemental.ep.MANIA, mania);
});

test("S2 converts physical damage after defense and honors fixed and zero working amounts", () => {
    const { state: initial, ref: host, config } = setup();
    const state = activate(initial, host);
    const physical = config.attributes.defense + 1000;
    const hit = incoming(state, host, physical, "PHYSICAL");
    near(hit.value.received.amount, 700);
    near(host.get(hit.state).elemental.ep.MANIA, 850);

    const fixed = update(state, host, setHook(hp.receiving, {
        id: "fixed-damage", priority: 10,
        invoke: (battle, _, value) => ({ state: battle, value: hp.fix(value) }),
    }));
    const fixedHit = incoming(fixed, host, physical, "PHYSICAL");
    near(fixedHit.value.received.amount, 1000);
    near(host.get(fixedHit.state).elemental.ep.MANIA, 850);

    const zero = update(state, host, setHook(hp.receiving, {
        id: "zero-damage", priority: 10,
        invoke: (battle, _, pending) => ({ state: battle, value: { ...pending, amount: 0 } }),
    }));
    const zeroHit = incoming(zero, host, physical, "PHYSICAL");
    near(zeroHit.value.received.amount, 0);
    near(host.get(zeroHit.state).elemental.ep.MANIA, 1000);
});

test("S2 module changes outgoing and self-converted EP only while currently blocking", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const target = enemy(initial, [2.1,1]);
    let state = activate(target.state, host);
    state = blocking.acquire(state, host, target.ref);
    assert.equal(blocking.blocked(state, host).length, 1);
    const hit = incoming(state, host, 1000);
    state = hit.state;
    near(hit.value.received.amount, 630);
    near(host.get(state).elemental.ep.MANIA, 1000 - 900 * 0.15 * 1.15);

    const outgoing = injure(state, target.ref, "MANIA", 100, host);
    state = outgoing.state;
    near(outgoing.value.application.epLoss, 115);

    state = blocking.release(state, blocking.relations(state, host));
    const afterRelease = incoming(state, host, 1000);
    near(host.get(afterRelease.state).elemental.ep.MANIA, 1000 - 900 * 0.15 * 2.15);
    const outgoingAgain = injure(afterRelease.state, target.ref, "MANIA", 100, host);
    near(outgoingAgain.value.application.epLoss, 100);
});

test("Caleido's talent grants natural HP recovery only while the recovery controller is active", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0, potential: 5 });
    let state = injure(initial, host, "EROSION", 1000).state;
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.02);
    const hpBefore = host.get(state).vitality.health.hp;
    state = step(state, []);
    near(host.get(state).vitality.health.hp - hpBefore, maxHp(state, host) * 0.02 / 30);
    state = advance(state, 299);
    assert.equal(elemental.isRecovering(host.get(state)), false);
    near(resolveRecoverySpeed(state, host.get(state)), 0);

    state = injure(state, host, "MANIA", 1000).state;
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.08);
    state = elemental.reduceDuration(state, host, 450);
    assert.equal(elemental.isRecovering(host.get(state)), false);
    near(resolveRecoverySpeed(state, host.get(state)), 0);
    // Independent Mania child remains even after recovery ends.
    assert.ok(forHost(state, host).some(effect => effect.definition.id === "elemental/mania/action-damage"));
    assert.equal(actions.resolveSpeed(host.get(state)), 150);
});

test("S2 nests a Mania burst inside Burn startup and ends talent recovery with the outer recovery budget", () => {
    const { state: initial, ref: host } = setup();
    let state = activate(initial, host);
    state = injure(state, host, "MANIA", 900).state;
    const outer = injure(state, host, "BURN", 1000);
    state = outer.state;
    const recovery = elemental.getRecovery(host.get(state));
    assert.equal(recovery.type, "MANIA");
    assert.equal(recovery.durationTicks, 300);
    assert.deepEqual(recovery.trackedRoots.map(root => root.get(state).state.type), ["MANIA", "BURN"]);
    assert.equal(outer.value.application.burst.get(state).state.type, "BURN");
    assert.deepEqual(host.get(state).elemental.ep, elemental.elementValues(0));
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.06);

    const whileRecovering = incoming(state, host, 100);
    state = whileRecovering.state;
    near(whileRecovering.value.received.amount, 70);
    assert.deepEqual(host.get(state).elemental.ep, elemental.elementValues(0));
    assert.equal(elemental.getRecovery(host.get(state)).ref, recovery.ref);

    state = advance(state, 300);
    assert.equal(elemental.getRecovery(host.get(state)), null);
    near(resolveRecoverySpeed(state, host.get(state)), 0);
    assert.ok(forHost(state, host).some(effect => effect.definition.id === "elemental/mania/action-damage"));
    assert.equal(actions.resolveSpeed(host.get(state)), 150);
    assert.deepEqual(host.get(state).elemental.ep, elemental.elementValues(1000));

    const again = incoming(state, host, 1000);
    near(again.value.received.amount, 630);
    near(host.get(again.state).elemental.ep.MANIA, 865);

    // A second Burn with insufficient Mania injury applies normal converted EP
    // then clears the pool as recovery begins; the older Mania child is no longer
    // the active recovery type.
    const second = injure(again.state, host, "BURN", 1000);
    state = second.state;
    const secondRecovery = elemental.getRecovery(host.get(state));
    assert.equal(secondRecovery.type, "BURN");
    assert.equal(secondRecovery.durationTicks, 300);
    assert.deepEqual(secondRecovery.trackedRoots.map(root => root.get(state).state.type), ["BURN"]);
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.02);
    assert.deepEqual(host.get(state).elemental.ep, elemental.elementValues(0));
    const conversions = state.events.filter(event => event.type === "ELEMENTAL_INJURY" && event.elementType === "MANIA");
    near(conversions.at(-1).amount, 180);
});
