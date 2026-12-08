// Contract: [targeting](../../../docs/architecture/targeting.md).
import { attribute as defineAttribute, vitality as defineVitality, elemental as defineElemental } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import { topK } from "../../../dist/core/common/collection/order.js";
import { battle, get } from "../../helpers/battle.js";
import { step } from "../../../dist/core/battle/index.js";
import { update } from "../../../dist/core/unit/operations.js";
import * as units from "../../../dist/core/unit/query.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import * as targetable from "../../../dist/core/unit/capability/targetable/capability.js";
import * as vitality from "../../../dist/core/unit/capability/vitality/index.js";
import * as elemental from "../../../dist/core/unit/capability/elemental/index.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { setType } from "../../../dist/core/unit/capability/layer/index.js";
import { disappear } from "../../../dist/core/unit/capability/presence/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { healFree } from "../../../dist/core/effects/protection.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import { effectInitial } from "../../helpers/effect.js";

const living = {
    id: "target", hooks: Hooks.empty(),
    targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] },
    vitality: defineVitality(100),
    classification: { type: "DEVICE", side: "ENEMY", filterTags: [], groupTags: [] }, layer: { type: "GROUND" },
};
const ids = candidates => Array.from(candidates, target => target.ref.id);
const candidates = units.all;
function wound(state, target, power) {
    const request = {
        source: null, target,
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", hitRecovery: true, killer: null, parameters: { type: "TRUE", attack: { power, multiplier: 1, addition: 0 } },
    };
    return hpDamage.applyDamage(request, hpDamage.calculateDamage(state, request, null), null).state;
}
function injure(state, target, power) {
    const request = { source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power } };
    return epDamage.applyDamage(request, epDamage.calculateDamage(state, request, null), null);
}

test("standard HP eligibility is independent of the chosen range origin and uses current spatial facts", () => {
    const hitbox = { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.7 } };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty(), classification: { type: "DEVICE", side: "ALLY", filterTags: [], groupTags: [] } }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { ...living, hitbox }, position: [2.6, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: { ...living, hitbox }, position: [2.6, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: { ...living, presence: {} }, position: [2.6, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: { ...living, classification: { type: "DEVICE", side: "ALLY", filterTags: [], groupTags: [] }, hitbox }, position: [1, 1] },
    ]);
    state = update(state, units.ref(get(state, 2)), setType("AIR"));
    const source = get(state, 0);
    const within = targeting.inRange([1, 1], [{ type: "CIRCLE", offset: [0, 0], radius: 1 }]);
    const damageFilter = targeting.damage(source);
    const eligible = state => candidates(state).filter(damageFilter(state));

    assert.deepEqual(ids(eligible(state)), [1, 2, 3]);
    assert.deepEqual(ids(eligible(state).filter(within)), [1, 2]);
    assert.deepEqual(ids(eligible(state).filter(within)
        .filter(targeting.inLayers(["GROUND"]))), [1]);
    state = update(state, units.ref(get(state, 1)), targetable.setCategory("OBSTACLE"));
    const inRange = eligible(state).filter(within);
    assert.deepEqual(ids(inRange.filter(targeting.inCategories(["DEFAULT"]))), [2]);
    assert.deepEqual(ids(inRange.filter(targeting.inCategories(["OBSTACLE"]))), [1]);
    state = update(state, units.ref(get(state, 3)), disappear());
    assert.deepEqual(ids(eligible(state)), [1, 2]);
    assert.equal(targetable.allowsRestrictions(state, source)(get(state, 3)), true);
});

test("a stored damage filter evaluates restrictions with the supplied battle state", () => {
    const initial = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty(), classification: { type: "DEVICE", side: "ALLY", filterTags: [], groupTags: [] } }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: living, position: [1, 0] },
    ]);
    const enabledAt = initial.tick + 1;
    const launched = update(initial, units.ref(get(initial, 1)), targetable.setRestriction({
        group: null,
        id: "delayed-selection", value: { allows: state => state.tick >= enabledAt },
    }));
    const eligible = targeting.damage(get(launched, 0));
    const impact = step(launched, []);

    assert.deepEqual(ids(candidates(launched).filter(eligible(launched))), []);
    assert.deepEqual(ids(candidates(impact).filter(eligible(impact))), [1]);
});

test("standard eligibility guards accept heterogeneous units and preserve definition-based restriction exemptions", () => {
    const full = { ...living, elemental: defineElemental(enemyBursts) };
    const { targetable: omittedTargetable, ...withoutTargetable } = full;
    const { vitality: omittedVitality, ...withoutVitality } = full;
    const { elemental: omittedElemental, ...withoutElemental } = full;
    const { classification: omittedClassification, ...withoutClassification } = full;
    const { layer: omittedLayer, ...withoutLayer } = full;
    const source = side => ({
        id: "source", hooks: Hooks.empty(),
        classification: { type: "DEVICE", side, filterTags: [], groupTags: [] },
    });
    let state = battle([
        source("ALLY"), source("ENEMY"), full, withoutTargetable, withoutVitality,
        withoutElemental, withoutClassification, withoutLayer,
    ].map((definition, x) => ({ definition, hooks: Hooks.empty(), initial: {}, position: [x, 1] })));
    for (const id of [2, 3, 5, 6, 7]) state = wound(state, units.ref(get(state, id)), 50);
    for (const id of [2, 3, 4, 6, 7]) state = injure(state, units.ref(get(state, id)), 200).state;

    const winner = { allows: () => false };
    const weaker = { allows: () => false };
    const restricted = units.ref(get(state, 2));
    state = update(state, restricted, targetable.setRestriction({
        id: "weaker", group: { id: "targeting", priority: 0 }, value: weaker,
    }));
    state = update(state, restricted, targetable.setRestriction({
        id: "winner", group: { id: "targeting", priority: 1 }, value: winner,
    }));

    for (const [qualify, sourceId, expected] of [
        [targeting.damage, 0, [5, 7]],
        [targeting.healing, 1, [5, 7]],
        [targeting.elementDamage, 0, [4, 7]],
        [targeting.elementHealing, 1, [4, 7]],
    ]) {
        const origin = get(state, sourceId);
        assert.deepEqual(ids(candidates(state).filter(qualify(origin)(state))), expected);
        assert.deepEqual(ids(candidates(state).filter(qualify(origin, restriction => restriction === weaker)(state))), expected);
        const seen = [];
        const exempted = qualify(origin, restriction => {
            seen.push(restriction);
            return restriction === winner;
        })(state);
        assert.deepEqual(ids(candidates(state).filter(exempted)), [2, ...expected]);
        assert.deepEqual(seen, [winner]);
    }

    assert.deepEqual(ids(candidates(state).filter(targeting.inCategories(["DEFAULT"]))), [2, 4, 5, 6, 7]);
    assert.deepEqual(ids(candidates(state).filter(targeting.inCategories([]))), []);
    assert.deepEqual(ids(candidates(state).filter(targeting.inLayers(["GROUND", "AIR"]))), [2, 3, 4, 5, 6]);
    assert.deepEqual(ids(candidates(state).filter(targeting.inLayers([]))), []);
});

test("mixed healing keeps HP or EP demand while only an ACTIVE healFree marker restricts HP selection", () => {
    const patient = {
        ...living, classification: { type: "DEVICE", side: "ALLY", filterTags: [], groupTags: [] },
        elemental: defineElemental(enemyBursts),
    };
    let state = battle([
        ...[0, 1, 2, 3].map(x => ({ hooks: Hooks.empty(), initial: {}, definition: patient, position: [x, 1] })),
        { hooks: Hooks.empty(), initial: {}, definition: { ...patient, vitality: { ...patient.vitality, maxHp: defineAttribute(10000, 1) } }, position: [4, 1] },
    ]);
    const enlarged = units.ref(get(state, 1));
    state = update(state, enlarged, vitality.setMaxHpContribution({
        group: null,
        id: "larger-hp", value: [modifier({ finalAddition: 300 })],
    }));
    state = wound(state, enlarged, 300);
    state = injure(state, units.ref(get(state, 2)), 200).state;
    state = injure(state, units.ref(get(state, 4)), 1000).state;
    state = update(state, enlarged, elemental.setRestriction("healingRestrictions", {
        group: null,
        id: "no-ep-healing", value: { allows: () => false },
    }));
    const source = get(state, 0);
    const healing = targeting.healing(source);
    const elementHealing = targeting.elementHealing(source);
    const hpRecipients = state => candidates(state).filter(healing(state));
    const epRecipients = state => candidates(state).filter(elementHealing(state));
    const recipients = state => {
        const hp = healing(state);
        const ep = elementHealing(state);
        return candidates(state).filter(target => hp(target) || ep(target));
    };

    assert.ok(elemental.isRecovering(get(state, 4)));
    assert.equal(vitality.hpRatio(get(state, 1)), 0.25);
    assert.deepEqual(ids(topK(hpRecipients(state), 3, targeting.hpRatio)), [1, 4]);
    assert.deepEqual(ids(recipients(state)), [1, 2, 4]);

    const patientRef = units.ref(get(state, 2));
    state = wound(state, patientRef, 50);
    const marker = effects.install(state, patientRef, healFree, { ...effectInitial, enabled: false });
    state = marker.state;
    assert.deepEqual(ids(hpRecipients(state)), [1, 2, 4]);
    state = effects.setEnabled(state, marker.value, true);
    assert.deepEqual(ids(hpRecipients(state)), [1, 4]);
    assert.deepEqual(ids(epRecipients(state)), [2]);
    assert.deepEqual(ids(recipients(state)), [1, 2, 4]);
});

test("EP selection checks current resource eligibility without executing reception Restrictions", () => {
    const receiver = {
        id: "ep-receiver", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] },
        classification: { type: "DEVICE", side: "ALLY", filterTags: [], groupTags: [] },
        elemental: defineElemental(enemyBursts),
    };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty(), classification: { type: "DEVICE", side: "ENEMY", filterTags: [], groupTags: [] } }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: receiver, position: [1, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { ...receiver, classification: { type: "DEVICE", side: "NEUTRAL", filterTags: [], groupTags: [] } }, position: [2, 0] },
    ]);
    const target = units.ref(get(state, 1));
    let damageChecks = 0;
    let healingChecks = 0;
    state = update(state, target, elemental.setRestriction("damageRestrictions", {
        group: null,
        id: "receive-damage", value: { allows() { damageChecks++; return false; } },
    }));
    state = update(state, target, elemental.setRestriction("healingRestrictions", {
        group: null,
        id: "receive-healing", value: { allows() { healingChecks++; return false; } },
    }));
    const damageCandidates = state => candidates(state).filter(targeting.elementDamage(get(state, 0))(state));
    const healingCandidates = state => candidates(state).filter(targeting.elementHealing(get(state, 1))(state));

    assert.deepEqual(ids(damageCandidates(state)), [1]);
    assert.deepEqual(ids(healingCandidates(state)), []);
    assert.equal(damageChecks, 0);
    assert.equal(healingChecks, 0);
    assert.equal(injure(state, target, 200).value.type, "REJECTED");
    assert.ok(damageChecks > 0);
    state = update(state, target, elemental.removeRestriction("damageRestrictions", "receive-damage"));
    state = injure(state, target, 200).state;
    assert.deepEqual(ids(healingCandidates(state)), [1]);
    assert.equal(healingChecks, 0);
    const burst = injure(state, target, 1000);
    state = burst.state;
    assert.ok(elemental.isRecovering(get(state, 1)));
    assert.deepEqual(ids(damageCandidates(state)), []);
    assert.deepEqual(ids(healingCandidates(state)), []);
    // Removing the actual burst effect does not end the independent recovery.
    state = effects.remove(state, burst.value.application.burst);
    assert.ok(elemental.isRecovering(get(state, 1)));
    assert.deepEqual(ids(damageCandidates(state)), []);
    assert.deepEqual(ids(healingCandidates(state)), []);

    const recovery = elemental.getRecovery(get(state, 1));
    state = elemental.reduceDuration(state, target, recovery.durationTicks);
    assert.deepEqual(ids(damageCandidates(state)), [1]);
    assert.deepEqual(ids(healingCandidates(state)), []);
    state = injure(state, target, 200).state;
    assert.deepEqual(ids(healingCandidates(state)), [1]);
    assert.equal(healingChecks, 0);
});
