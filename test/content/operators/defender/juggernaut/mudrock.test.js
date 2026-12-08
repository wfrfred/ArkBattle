// Contract: [Mudrock](../../../../../docs/content/operators/defender/juggernaut/mudrock.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { isMudrockShield } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/talent.js";
import { loadTables } from "../../../../../dist/data/load.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { getUnit } from "../../../../helpers/unit.js";
import { advanceTo, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { remove, update } from "../../../../../dist/core/unit/operations.js";
import { ref, setHook } from "../../../../../dist/core/unit/index.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as hpDecrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { advance as advanceBlocking } from "../../../../../dist/core/battle/blocking/index.js";
import { forHost, install, setEnabled, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { stun, frozenForAlly, silence } from "../../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../dist/core/effects/protection.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { activate, activationStarted, cancel as cancelSkill, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { ref as skillRef } from "../../../../helpers/skill.js";
import { advance as advanceAction, cancel as cancelAction, resolveAttackPeriod, setSpeedContribution } from "../../../../../dist/core/unit/capability/action/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { resolveDefense, setContribution, setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setType } from "../../../../../dist/core/unit/capability/layer/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { appear } from "../../../../../dist/core/unit/capability/presence/operations.js";
import { turn } from "../../../../../dist/core/unit/capability/facing/index.js";

const tables = await loadTables();
const base = { module: null, elite: 2, level: 90, potential: 1, skillIndex: 1, skillLevel: 7, trust: 100 };
const moduleX = "uniequip_002_mudrok";
const x3 = { module: { id: moduleX, level: 3 } };
const { maxHp: baseMaxHp, attack: baseAttack, defense: baseDefense } = resolve(base, tables).attributes;
const moduleXMaxHp = resolve({ ...base, ...x3 }, tables).attributes.maxHp;
const enemy = (position, fields = {}) => ({ position, fields });
const blockable = { volume: 1, restrictions: [] };
const sarkaz = { groups: [], filters: ["sarkaz"] };

function setup(configuration = {}, targets = []) {
    const placed = placeOperator(battle(), create(resolve({ ...base, ...configuration }, tables)), [0, 0]);
    let state = placed.state;
    for (const { position, fields } of targets) {
        state = target(state, position, {
            locomotion: { halfBodyWidth: 0, speed: attribute(0.1, 0), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
            ...fields,
        }, { locomotion: { mode: "WALK" } }).state;
    }
    return { host: placed.ref, battle: advanceBlocking(state) };
}
const actor = state => getUnit(state, 0);
const execution = (state, id) => actor(state).action.actions.get(id).execution?.ref;
const hit = (state, source = null, power = 100, overrides = {}) => damage(state, {
    source: source === null ? null : ref(getUnit(state, source)), target: ref(actor(state)),
    parameters: parameters(power, "TRUE"), ...overrides,
});
const shield = (state, host) => forHost(state, host).find(isMudrockShield);
const hp = (state, id = 0) => getUnit(state, id).vitality.health.hp;
const sp = state => actor(state).skill.sp.value;
function charge(state) {
    const unit = actor(state);
    return modify(state, ref(unit), unit.skill.definition.activation.cost - sp(state), false).state;
}
function wound(state) {
    state = hit(state, null, 1).state;
    state = hit(state, null, hp(state) - 1000).state;
    return modify(state, ref(actor(state)), -sp(state), false).state;
}
function begin(state) {
    const activated = activate(charge(state), skillRef(actor(state)), null);
    assert.notEqual(activated.value, null);
    return activated;
}
const stunned = (state, id) => forHost(state, ref(getUnit(state, id))).find(effect => effect.definition === stun);

test("Shield starts with one layer, caps at three and restarts a full interval after the first break", () => {
    const fixture = setup();
    const initial = hit(fixture.battle);
    assert.equal(initial.value.received.reason, "BLOCKED");
    assert.equal(hit(initial.state).value.application.hpLoss, 100);

    let state = advanceTo(fixture.battle, 1000);
    for (let layer = 0; layer < 3; layer++) {
        const shielded = hit(state);
        assert.equal(shielded.value.received.reason, "BLOCKED");
        state = shielded.state;
    }
    assert.equal(hit(state).value.application.hpLoss, 100);
    const before = hit(advanceTo(state, 1269));
    assert.equal(before.value.application.hpLoss, 100);
    const recovered = hit(advanceTo(before.state, 1270));
    assert.equal(recovered.value.received.reason, "BLOCKED");
    assert.equal(hit(recovered.state).value.application.hpLoss, 100);
});

test("Shield breaks below cap preserve charge progress; disabling pauses that progress", () => {
    let state = advanceTo(setup().battle, 350);
    const first = hit(state);
    assert.equal(first.value.received.reason, "BLOCKED");
    const second = hit(advanceTo(first.state, 400));
    assert.equal(second.value.received.reason, "BLOCKED");

    const reference = shield(second.state, ref(actor(second.state))).ref;
    state = setEnabled(second.state, reference, false);
    state = setEnabled(advanceTo(state, 900), reference, true);
    const before = hit(advanceTo(state, 1039));
    assert.equal(before.value.application.hpLoss, 100);
    assert.equal(hit(advanceTo(before.state, 1040)).value.received.reason, "BLOCKED");
});

test("An environmental shield block heals and retains ordinary HIT recovery", () => {
    const state = advanceTo(wound(setup().battle), 270);
    const result = hit(state, null, 5000, { nature: "ENVIRONMENT" });
    assert.equal(result.value.received.reason, "BLOCKED");
    near(hp(result.state), 1000 + baseMaxHp * 0.2);
    assert.equal(sp(result.state), 1);
});

test("Module X grants extra SP and heals from current MaxHP only on a successful shield block", () => {
    const { battle, host } = setup(x3);
    let state = update(battle, host, setMaxHpContribution({
        id: "max-hp", group: null, value: [modifier({ addition: 1000 })],
    }));
    state = advanceTo(wound(state), 270);
    state = update(state, host, setHook(hpDamage.beforeReceive, {
        id: "fixed", priority: 200,
        invoke: (state, _context, pending) => ({ state, value: hpDecrease.fix(pending) }),
    }));
    const request = { source: null, target: host, attackType: "NORMAL", applyWay: "NONE",
        nature: "DAMAGE", hitRecovery: true, killer: null, parameters: parameters(100, "TRUE") };
    const denied = hpDamage.applyDamage(request, hpDamage.calculateDamage(state, request, null), {
        exclude: [], forbidden: new Set(["BLOCKED"]),
    });
    assert.equal(denied.value.application.hpLoss, 100);
    assert.equal(sp(denied.state), 1);
    const shielded = hit(state);
    assert.equal(shielded.value.received.reason, "BLOCKED");
    near(hp(shielded.state), 1000 + (moduleXMaxHp + 1000) * 0.23);
    assert.equal(sp(shielded.state), 3);
    assert.equal(hit(shielded.state).value.application.hpLoss, 100);

    // The denied block must leave the same layer available for the next hit.
    assert.equal(hit(denied.state).value.received.reason, "BLOCKED");
    const cancelled = update(state, host, setHook(hpDamage.beforeReceive, {
        id: "miss", priority: 201,
        invoke: (state, context, pending) => ({ state, value: hpDecrease.cancel(pending, "MISS", context.forbidden) }),
    }));
    const missed = hit(cancelled);
    assert.equal(missed.value.received.reason, "MISS");
    assert.equal(hp(missed.state), 1000);
    assert.equal(sp(missed.state), 0);
    assert.equal(shield(missed.state, host).state.layers, 1);
});

test("Sarkaz resistance stacks with the X trait independently of the shield lifetime", () => {
    const { battle, host } = setup(x3, [
        enemy([0.6, 0], { blockable, tags: sarkaz }),
        enemy([5, 0], { tags: sarkaz }),
        enemy([6, 0]),
    ]);
    const reference = shield(battle, host).ref;
    near(hit(battle, 1).value.received.amount, 59.5);
    const disabled = setEnabled(battle, reference, false);
    for (const state of [disabled, removeEffect(disabled, reference)]) {
        near(hit(state, 1).value.application.hpLoss, 59.5);
        near(hit(state, 2).value.application.hpLoss, 70);
        assert.equal(hit(state, 3).value.application.hpLoss, 100);
    }
    const fixed = update(disabled, host, setHook(hpDecrease.receiving, {
        id: "fixed", priority: 1,
        invoke: (state, _context, pending) => ({ state, value: hpDecrease.fix(pending) }),
    }));
    assert.equal(hit(fixed, 1).value.application.hpLoss, 100);
    assert.equal(hit(disabled, 1, 100, { nature: "LOSS" }).value.application.hpLoss, 100);
});

test("Shield ignores LOSS, adjustments and zero damage without consuming a layer", () => {
    const { battle, host } = setup();
    let state = hit(battle, null, 100, { nature: "LOSS" }).state;
    assert.equal(hp(state), baseMaxHp - 100);
    state = applyAdjustment(state, { source: null, target: host, killer: null, delta: -100 }).state;
    assert.equal(hp(state), baseMaxHp - 200);
    state = hit(state, null, 0).state;
    assert.equal(hp(state), baseMaxHp - 200);
    assert.equal(shield(state, host).state.layers, 1);
    assert.equal(hit(state).value.received.reason, "BLOCKED");
});

test("Shield keeps its receiving priority across disable and enable", () => {
    const { battle, host } = setup();
    const reference = shield(battle, host).ref;
    const peer = install(battle, host, blockOnce(), effectInitial);
    const higher = install(peer.state, host, blockOnce(1), effectInitial);
    const first = hit(higher.state);
    assert.equal(higher.value.get(first.state), undefined);
    assert.equal(reference.get(first.state).state.layers, 1);

    const disabled = setEnabled(first.state, reference, false);
    assert.equal(peer.value.get(hit(disabled).state), undefined);
    const enabled = hit(setEnabled(disabled, reference, true));
    assert.notEqual(peer.value.get(enabled.state), undefined);
    assert.equal(reference.get(enabled.state).state.layers, 0);
});

test("S2 waits for a ground target in its skill area, independent of ordinary range", () => {
    const { battle, host } = setup({}, [enemy([1, 1], { layer: { type: "AIR" } }), enemy([5, 0])]);
    let state = charge(update(battle, host, setTiles([])));
    state = step(state, []);
    assert.equal(actor(state).skill.activation, null);
    assert.equal(sp(state), 5);
    state = update(state, ref(getUnit(state, 1)), setType("GROUND"));
    state = step(state, []);
    assert.notEqual(actor(state).skill.activation, null);
    state = advanceTo(state, 22);
    near(hp(state, 1), 10000 - baseAttack * 2.1);
});

test("S2 replaces a released normal attack, binds at release and heals before ordered damage", () => {
    const { battle, host } = setup({}, [enemy([1, 0]), enemy([0.8, 0]), enemy([1, 0], { layer: { type: "AIR" } })]);
    let state = advanceTo(wound(battle), 20);
    const ordinary = execution(state, "normal-attack");
    assert.ok(ordinary);
    assert.ok([1, 2].some(id => hp(state, id) < 10000));
    state = turn(state, host, "LEFT");
    const before = [1, 2, 3].map(id => hp(state, id));
    state = step(charge(state), []);
    assert.equal(ordinary.get(state), undefined);
    state = update(state, host, setAttackContribution({
        id: "attack", group: null, value: [modifier({ addition: 100 })],
    }));
    state = update(state, ref(getUnit(state, 2)), setType("AIR"));
    state = update(state, ref(getUnit(state, 3)), setType("GROUND"));

    const hits = [];
    for (const id of [1, 2, 3]) {
        state = update(state, ref(getUnit(state, id)), setHook(hpDamage.beforeReceive, {
            id: "record-hit", priority: 200,
            invoke(state, _context, pending) {
                hits.push(id);
                near(hp(state), 1000 + baseMaxHp * 0.05);
                if (id === 1) {
                    state = update(state, ref(getUnit(state, 3)), setType("AIR"));
                    state = update(state, ref(getUnit(state, 2)), setType("GROUND"));
                    state = update(state, host, setAttackContribution({
                        id: "during-hit", group: null, value: [modifier({ addition: 500 })],
                    }));
                }
                return { state, value: pending };
            },
        }));
    }
    state = advanceTo(state, 40);
    assert.deepEqual(hits, []);
    assert.equal(hp(state), 1000);
    state = step(state, []);
    assert.equal(actor(state).facing.direction, "LEFT");
    assert.deepEqual(hits, [1, 3]);
    const amount = (baseAttack + 100) * 2.1;
    near(hp(state, 1), before[0] - amount);
    near(hp(state, 2), before[1]);
    near(hp(state, 3), before[2] - amount);
    assert.equal(stunned(state, 1)?.resistable, true);
    assert.equal(stunned(state, 1)?.expiration.remaining, 18);
    state = advanceTo(state, 59);
    assert.equal(stunned(state, 1), undefined);
});

test("S2 interrupts a pending normal attack and holds HIT recovery until its root ends", () => {
    let state = advanceTo(wound(setup({}, [enemy([1, 0])]).battle), 6);
    const ordinary = execution(state, "normal-attack");
    assert.ok(ordinary);
    const startTick = state.tick;
    state = step(charge(state), []);
    const activation = actor(state).skill.activation.ref;
    const special = execution(state, "mudrock/s2");
    assert.equal(ordinary.get(state), undefined);

    state = advanceTo(state, startTick + 20);
    for (let i = 0; i < 5; i++) state = hit(state, 1, 1).state;
    assert.equal(sp(state), 0);
    assert.equal(hp(state, 1), 10000);
    state = step(state, []);
    near(hp(state, 1), 10000 - baseAttack * 2.1);
    state = advanceTo(state, startTick + 48);
    for (let i = 0; i < 5; i++) state = hit(state, 1, 1).state;
    assert.equal(sp(state), 0);
    assert.equal(actor(state).skill.activation.ref, activation);
    state = step(state, []);
    assert.equal(special.get(state), undefined);
    assert.equal(actor(state).skill.activation, null);
    assert.ok(execution(state, "normal-attack"));

    for (let i = 0; i < 5; i++) state = hit(state, 1, 1).state;
    assert.equal(sp(state), 5);
    state = step(state, []);
    assert.notEqual(actor(state).skill.activation.ref, activation);
    assert.notEqual(execution(state, "mudrock/s2"), special);
    assert.equal(execution(state, "normal-attack"), undefined);
});

test("S2 has an uncapped slower root, not a duration-zero activation", () => {
    const { battle, host } = setup({}, [enemy([1, 0])]);
    let state = update(battle, host, setSpeedContribution({
        id: "attack-speed", group: null, value: [modifier({ addition: -50 })],
    }));
    state = step(charge(state), []);
    state = advanceTo(state, 40);
    assert.equal(hp(state, 1), 10000);
    state = step(state, []);
    near(hp(state, 1), 10000 - baseAttack * 2.1);
    state = advanceTo(state, 96);
    assert.notEqual(actor(state).skill.activation, null);
    state = step(state, []);
    assert.equal(actor(state).skill.activation, null);
});

test("S2 still heals and ends when its only target leaves after activation", () => {
    let state = step(charge(wound(setup({}, [enemy([1, 0])]).battle)), []);
    state = update(state, ref(getUnit(state, 1)), setType("AIR"));
    state = advanceTo(state, 21);
    near(hp(state), 1000 + baseMaxHp * 0.05);
    assert.equal(hp(state, 1), 10000);
    state = advanceTo(state, 49);
    assert.equal(actor(state).skill.activation, null);
});

test("Interrupting the S2 root ends its activation before or after release", () => {
    for (const tick of [5, 30]) {
        let state = step(charge(wound(setup({}, [enemy([1, 0])]).battle)), []);
        const activation = actor(state).skill.activation.ref;
        const special = execution(state, "mudrock/s2");
        state = cancelAction(advanceTo(state, tick), special, "INTERRUPTED");
        assert.equal(activation.get(state), undefined);
        state = advanceAction(state, special);
        assert.equal(special.get(state), undefined);
        near(hp(state), 1000 + (tick > 20 ? baseMaxHp * 0.05 : 0));
        near(hp(state, 1), 10000 - (tick > 20 ? baseAttack * 2.1 : 0));
    }
});

test("Ending S2 cancels its captured root; stale work cannot end the replacement activation", () => {
    let state = step(charge(wound(setup({}, [enemy([1, 0])]).battle)), []);
    const activation = actor(state).skill.activation.ref;
    const special = execution(state, "mudrock/s2");
    state = cancelSkill(advanceTo(state, 5), activation, "TEST");
    assert.equal(special.get(state), undefined);
    state = step(charge(state), []);
    const replacement = actor(state).skill.activation.ref;
    assert.notEqual(replacement, activation);
    state = advanceAction(advanceTo(state, 21), special);
    assert.equal(hp(state), 1000);
    assert.equal(hp(state, 1), 10000);
    state = advanceAction(advanceTo(state, 49), special);
    assert.equal(actor(state).skill.activation.ref, replacement);
    near(hp(state), 1000 + baseMaxHp * 0.05);
    near(hp(state, 1), 10000 - baseAttack * 2.1);
});

test("S1 adds temporary defense without switching normal attack; module shield SP obeys activation", () => {
    const { battle, host } = setup({ ...x3, skillIndex: 0 }, [enemy([1, 0], { vitality: vitality(100000) })]);
    let state = update(battle, host, setContribution("defense", {
        id: "other-defense", group: null, value: [modifier({ multiplier: 0.1 })],
    }));
    const defense = resolveDefense(state, actor(state)) / 1.1;
    state = hit(state).state;
    assert.equal(sp(state), 12);
    state = advanceTo(state, 30);
    assert.equal(sp(state), 13);
    state = charge(state);
    assert.equal(actor(state).skill.activation, null);
    const normal = execution(state, "normal-attack");
    state = begin(state).state;
    assert.equal(execution(state, "normal-attack"), normal);
    near(resolveDefense(state, actor(state)), defense * 1.7);
    assert.ok(normal);
    near(hp(state, 1), 100000 - resolveAttack(state, actor(state)));
    const incoming = damage(state, { source: null, target: host, parameters: parameters(2000) });
    near(incoming.value.application.hpLoss, 2000 - defense * 1.7);
    state = hit(advanceTo(incoming.state, 270)).state;
    assert.equal(sp(state), 0);
    state = advanceTo(state, 1230);
    assert.notEqual(actor(state).skill.activation, null);
    const late = execution(state, "normal-attack");
    assert.ok(late);
    state = step(state, []);
    assert.equal(actor(state).skill.activation, null);
    assert.equal(execution(state, "normal-attack"), late);
    near(resolveDefense(state, actor(state)), defense * 1.1);
    for (let i = 0; i < 3; i++) state = hit(state).state;
    near(damage(state, { source: null, target: host, parameters: parameters(2000) }).value.application.hpLoss, 2000 - defense * 1.1);
});

function moveSpeed(state, id) {
    const self = getUnit(state, id);
    return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, state, self);
}

test("S3 shelter interrupts combat, rejects damage and purifies conditions; awakening restores combat and stuns only ground enemies", () => {
    const { battle, host } = setup({ skillIndex: 2 }, [
        enemy([0.6, 0], { blockable }), enemy([1, 0], { layer: { type: "AIR" } }),
        enemy([0, 2]), enemy([4, 0]),
    ]);
    let state = step(battle, []);
    assert.equal(actor(state).blocker.relations.length, 1);
    const pending = execution(state, "normal-attack");
    assert.ok(pending);
    state = update(state, host, setTiles([]));
    state = update(state, host, setHook(activationStarted, {
        id: "conditions-at-activation",
        priority: 0,
        invoke(state) {
            for (const effect of [stun, frozenForAlly, silence]) {
                state = install(state, host, effect, effectInitial).state;
            }
            return { state, value: undefined };
        },
    }));
    const startedAt = state.tick;
    state = begin(state).state;
    assert.equal(pending.get(state), undefined);
    assert.equal(actor(state).blocker.relations.length, 0);
    const shieldBefore = shield(state, host).state;
    const incoming = hit(state);
    assert.equal(incoming.value.type, "REJECTED");
    assert.deepEqual(shield(incoming.state, host).state, shieldBefore);
    for (const condition of [stun, frozenForAlly, silence]) {
        assert.equal(forHost(state, host).some(effect => effect.definition === condition), false);
        assert.equal(install(state, host, condition, effectInitial).value, null);
    }
    near(resolveAttack(state, actor(state)), baseAttack);
    near(resolveDefense(state, actor(state)), baseDefense);
    for (const id of [1, 2, 3]) near(moveSpeed(state, id), 0.04);
    near(moveSpeed(state, 4), 0.1);
    state = advanceTo(state, startedAt + 300);
    assert.equal(isInvincible(state, host), true);
    assert.equal(hp(state, 1), 10000);
    assert.equal(actor(state).blocker.relations.length, 0);
    state = step(state, []);
    assert.equal(isInvincible(state, host), false);
    near(resolveAttack(state, actor(state)), baseAttack * 2);
    near(resolveDefense(state, actor(state)), baseDefense * 1.5);
    near(resolveAttackPeriod(actor(state)), 48 * 0.7);
    for (const id of [1, 2, 3, 4]) near(moveSpeed(state, id), 0.1);
    for (const id of [1, 3]) {
        assert.equal(stunned(state, id)?.resistable, true);
        assert.equal(stunned(state, id)?.expiration.remaining, 105);
    }
    for (const id of [2, 4]) assert.equal(stunned(state, id), undefined);
    for (const condition of [stun, frozenForAlly, silence]) assert.notEqual(install(state, host, condition, effectInitial).value, null);
    assert.equal(actor(state).blocker.relations.length, 1);
    const departed = remove(state, host, { reason: "RETREAT" });
    assert.ok(stunned(departed, 1));
});

test("S3 continuously repairs missing slow effects and tracks new or departing enemies", () => {
    const { battle, host } = setup({ skillIndex: 2 }, [enemy([1, 0]), enemy([0, 2]), enemy([1, 0])]);
    let state = begin(battle).state;
    const slow = (state, id) => forHost(state, ref(getUnit(state, id))).find(effect => effect.definition.id === "mudrock/s3-slow");
    const missing = slow(state, 1);
    const retained = slow(state, 2);
    const leaving = slow(state, 3);
    state = removeEffect(state, missing.ref);
    state = update(state, ref(getUnit(state, 3)), appear([4, 0]));
    const arriving = target(state, [1, 0], {
        locomotion: { halfBodyWidth: 0, speed: attribute(0.1, 0), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }, { locomotion: { mode: "WALK" } });
    state = step(arriving.state, []);
    assert.notEqual(slow(state, 1).ref, missing.ref);
    assert.equal(slow(state, 2).ref, retained.ref);
    assert.equal(leaving.ref.get(state), undefined);
    near(moveSpeed(state, 3), 0.1);
    near(moveSpeed(state, arriving.ref.id), 0.04);
    near(moveSpeed(state, 1), 0.04);
});

test("S3 enhanced attack uses the block-count limit with blocked-first selection, then restores normal attack", () => {
    const { battle } = setup({ skillIndex: 2 }, [
        enemy([1, 0]), enemy([1, 0]), enemy([1, 0], { targetable: {
            category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [],
        } }), enemy([0, 2]), enemy([0.6, 0], { blockable }),
    ].map(({ position, fields }) => enemy(position, { ...fields, vitality: vitality(100000) })));
    let state = begin(battle).state;
    state = advanceTo(state, 317);
    for (const id of [1, 2, 3, 4, 5]) assert.equal(hp(state, id), 100000);
    state = step(state, []);
    // Blocking settles after actions, so the first awake attack has not yet bound a blocked prefix.
    for (const id of [1, 2, 3]) near(hp(state, id), 100000 - baseAttack * 2);
    for (const id of [4, 5]) assert.equal(hp(state, id), 100000);
    const hits = [];
    for (const id of [1, 2, 3, 4, 5]) {
        state = update(state, ref(getUnit(state, id)), setHook(hpDamage.beforeReceive, {
            id: "record-hit", priority: 200,
            invoke(state, _context, pending) {
                hits.push(id);
                return { state, value: pending };
            },
        }));
    }
    state = advanceTo(state, 352);
    assert.deepEqual(hits, [5, 1, 2]);

    state = advanceTo(state, 900);
    assert.notEqual(actor(state).skill.activation, null);
    const special = execution(state, "mudrock/s3");
    assert.ok(special);
    state = step(state, []);
    assert.equal(actor(state).skill.activation, null);
    assert.equal(special.get(state), undefined);
    near(resolveAttack(state, actor(state)), baseAttack);
    near(resolveDefense(state, actor(state)), baseDefense);
    near(resolveAttackPeriod(actor(state)), 48);
    assert.ok(execution(state, "normal-attack"));
});

test("S3 ending early during shelter clears restrictions and all aura children without awakening", () => {
    const { battle, host } = setup({ skillIndex: 2 }, [enemy([0.6, 0], { blockable }), enemy([0, 2])]);
    const activated = begin(battle);
    near(moveSpeed(activated.state, 1), 0.04);
    let state = cancelSkill(activated.state, activated.value, "TEST");
    assert.equal(isInvincible(state, host), false);
    assert.notEqual(install(state, host, silence, effectInitial).value, null);
    state = step(state, []);
    assert.equal(actor(state).blocker.relations.length, 1);
    assert.ok(execution(state, "normal-attack"));
    const departed = remove(activated.state, host, { reason: "RETREAT" });
    for (const ended of [state, departed]) for (const id of [1, 2]) {
        near(moveSpeed(ended, id), 0.1);
        assert.equal(stunned(ended, id), undefined);
    }
});
