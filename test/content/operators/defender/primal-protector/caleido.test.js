// Contract: [Caleido](../../../../../docs/content/operators/defender/primal-protector/caleido.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/defender/primal-protector/caleido/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/primal-protector/caleido/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as elemental from "../../../../../dist/core/unit/capability/elemental/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveMaxHp, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { attribute, elemental as elementalFixture } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { placeOperator, target, advanceTo, advanceUntil, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { battle } from "../../../../helpers/battle.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_caledo", level: 3 };

function setup(overrides = {}) {
    const config = resolve({ ...profile, ...overrides }, tables);
    return placeOperator(battle(), create(config), [2, 1]);
}

function enemy(state, position) {
    return target(state, position, {
        blockable: { volume: 1, restrictions: [] },
        elemental: { ...elementalFixture(enemyBursts), maxEp: attribute(2000, 1) },
    });
}

function injure(state, host, type, power, source = null) {
    const request = { source, target: host, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: { type, power } };
    return ep.applyDamage(request, ep.calculateDamage(state, request, null), null);
}

function incoming(state, host, power) {
    return damage(state, { attackHit: null, source: null, target: host, parameters: parameters(power, "ARTS") });
}

function activate(state, host) {
    state = chargeAndRequest(state, host, 100);
    return advanceUntil(state, current => host.get(current).skill.activation !== null, 16);
}

function maxHp(state, host) {
    const self = host.get(state);
    return resolveMaxHp(self.definition.vitality, self.vitality);
}

test("S1 independently applies current-ATK Mania injury and scaled physical damage", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0 });
    const victim = enemy(initial, [2, 1.2]);
    let state = skills.modify(victim.state, host, 3, false).state;
    state = step(state, []);
    state = update(state, host, setAttackContribution({
        id: "attack-bonus", group: null, value: [modifier({ multiplier: 1 })],
    }));
    const attack = resolveAttack(state, host.get(state));

    state = advanceUntil(state, current => current.events.some(event =>
        event.type === "DAMAGE" && event.targetUnitId === victim.ref.id), 100);
    const hits = state.events.filter(event =>
        event.targetUnitId === victim.ref.id && ["ELEMENTAL_INJURY", "DAMAGE"].includes(event.type));
    assert.deepEqual(hits.map(event => event.type), ["ELEMENTAL_INJURY", "DAMAGE"]);
    assert.equal(hits[0].elementType, "MANIA");
    assert.equal(hits[1].damageType, "PHYSICAL");
    near(hits[0].amount, attack * 0.5);
    near(hits[1].amount, attack * 2.9);
});

test("S2 startup leaves maximum HP, ATK and incoming damage conversion unchanged until cast", () => {
    const { state: initial, ref: host } = setup();
    const attack = resolveAttack(initial, host.get(initial));
    const maximum = maxHp(initial, host);
    let state = chargeAndRequest(initial, host, 100);
    const requestedAt = state.tick;
    state = advanceTo(state, requestedAt + 15);
    near(maxHp(state, host), maximum);
    near(resolveAttack(state, host.get(state)), attack);
    const previousEp = host.get(state).elemental.ep.MANIA;
    state = incoming(state, host, 100).state;
    near(host.get(state).elemental.ep.MANIA, previousEp);
    state = advanceTo(state, requestedAt + 16);
    assert.ok(maxHp(state, host) > maximum);
    assert.ok(resolveAttack(state, host.get(state)) > attack);
    state = incoming(state, host, 100).state;
    assert.ok(host.get(state).elemental.ep.MANIA < previousEp);
});

test("S2 converts damage during Burn startup into a nested Mania burst", () => {
    const { state: initial, ref: host } = setup();
    let state = activate(initial, host);
    state = injure(state, host, "MANIA", 820).state;
    const hpBefore = host.get(state).vitality.health.hp;

    const result = injure(state, host, "BURN", 1000);
    state = result.state;
    const events = state.events.filter(event =>
        event.targetUnitId === host.id && event.type === "ELEMENTAL_INJURY" && event.elementType === "MANIA");
    near(events.at(-1).amount, 1200 * 0.15);
    near(hpBefore - host.get(state).vitality.health.hp, 1200 * 0.7);
    assert.equal(elemental.getRecovery(host.get(state)).type, "MANIA");
    const bursts = host.get(state).definition.elemental.bursts;
    const active = forHost(state, host).filter(effect => effect.lifecycle === "ACTIVE");
    assert.ok(active.some(effect => effect.definition === bursts.MANIA));
    assert.ok(active.some(effect => effect.definition === bursts.BURN));
});

test("Caleido's talent follows the active recovery type and stops healing at recovery end", () => {
    const { state: initial, ref: host } = setup({ skillIndex: 0 });
    let state = injure(initial, host, "EROSION", 1000).state;
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.02);
    const hpBefore = host.get(state).vitality.health.hp;
    state = step(state, []);
    near(host.get(state).vitality.health.hp - hpBefore, maxHp(state, host) * 0.02 / 30);
    state = advanceUntil(state, current => elemental.getRecovery(host.get(current)) === null, 400);
    near(resolveRecoverySpeed(state, host.get(state)), 0);

    state = injure(state, host, "MANIA", 1000).state;
    near(resolveRecoverySpeed(state, host.get(state)), maxHp(state, host) * 0.06);
    state = advanceUntil(state, current => elemental.getRecovery(host.get(current)) === null, 500);
    near(resolveRecoverySpeed(state, host.get(state)), 0);
});

test("PRP-X also boosts S2 self-converted Mania injury while blocking another target", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    let state = activate(initial, host);
    const unblocked = incoming(state, host, 1000);
    state = unblocked.state;
    near(host.get(state).elemental.ep.MANIA, 1000 - 900 * 0.15);
    const victim = enemy(state, [2.1, 1]);
    state = blocking.acquire(victim.state, host, victim.ref);
    const blocked = incoming(state, host, 1000);
    state = blocked.state;
    near(host.get(state).elemental.ep.MANIA, 1000 - 900 * 0.15 * 2.15);
});
