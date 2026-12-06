// Contract: [Action](../../../docs/architecture/action.md), [Resource](../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalAttack, normalDamage } from "../../../dist/content/common/output.js";
import { completed, output, targetApplied } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import { setAttackContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { fixtureBattle, initialize } from "../../helpers/unit.js";

test("normalDamage preserves explicit source, power and killer while resource hooks enforce source lifecycle", () => {
    const requests = [];
    let outputCalls = 0;
    const target = initialize({
        id: 1, position: [1, 0],
        definition: { id: "target", vitality: vitality(1000), hooks: Hooks.empty().set(targetApplied, {
            id: "observe-request", priority: 0,
            invoke(state, { request }) {
                requests.push(request);
                return { state, value: undefined };
            },
        }) },
    });
    const targetRef = units.ref(target);
    const attacker = initialize({
        id: 0, position: [0, 0],
        definition: { id: "attacker", offense: { attack: attribute(40) }, hooks: Hooks.empty()
            .set(output, {
                id: "bonus", priority: 0,
                invoke(state, _context, amount) {
                    outputCalls++;
                    return { state, value: amount + 10 };
                },
            })
            .set(units.removing, {
                id: "damage-while-ending", priority: 0,
                invoke(state) {
                    assert.equal(source.get(state).lifecycle, "ENDING");
                    return { state: hit(state, source, 50).state, value: undefined };
                },
            }) },
    });
    const source = units.ref(attacker);
    const hit = (state, identity, power, killer = identity) => normalDamage(state, {
        source: identity, killer, target: targetRef, applyWay: "RANGED",
        type: "PHYSICAL", power, multiplier: 2,
    });
    const initial = units.add(units.add(fixtureBattle(), attacker), target);
    const boosted = units.update(initial, source, setAttackContribution({
        id: "after-launch", group: null, value: [modifier({ addition: 20 })],
    }));

    const active = hit(boosted, source, 50);
    assert.equal(active.value.type, "APPLIED");
    assert.equal(targetRef.get(active.state).vitality.health.hp, 890);

    const removed = units.remove(boosted, source, { reason: "SCRIPT" });
    assert.equal(source.get(removed), undefined);
    assert.equal(targetRef.get(removed).vitality.health.hp, 900);
    const absent = hit(removed, null, 40);
    assert.equal(absent.value.type, "APPLIED");
    assert.equal(targetRef.get(absent.state).vitality.health.hp, 820);
    const historicalKiller = hit(removed, null, 40, source);
    assert.equal(historicalKiller.value.type, "APPLIED");
    assert.equal(targetRef.get(historicalKiller.state).vitality.health.hp, 820);
    assert.equal(outputCalls, 1);

    assert.deepEqual(requests.map(request => ({
        source: request.source, killer: request.killer, power: request.parameters.attack.power,
        multiplier: request.parameters.attack.multiplier, attackType: request.attackType,
        nature: request.nature, applyWay: request.applyWay, hitRecovery: request.hitRecovery,
    })), [
        { source, killer: source, power: 50, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
        { source, killer: source, power: 50, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
        { source: null, killer: null, power: 40, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
        { source: null, killer: source, power: 40, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
    ]);
});

test("normalAttack samples current ATK and rejects unavailable sources or non-Vitality targets before settlement", () => {
    const requests = [];
    const attacker = initialize({
        id: 0, position: [0, 0],
        definition: { id: "attacker", offense: { attack: attribute(40) }, hooks: Hooks.empty() },
    });
    const target = initialize({
        id: 1, position: [1, 0],
        definition: { id: "target", vitality: vitality(1000), hooks: Hooks.empty().set(completed, {
            id: "observe-completed", priority: 0,
            invoke(state, context) {
                requests.push(context.request);
                return { state, value: undefined };
            },
        }) },
    });
    const bare = initialize({
        id: 2, position: [2, 0],
        definition: { id: "bare", hooks: Hooks.empty() },
    });
    const input = {
        source: units.ref(attacker), target: units.ref(target), applyWay: "MELEE", type: "ARTS",
    };
    const initial = units.add(units.add(units.add(fixtureBattle(), attacker), target), bare);
    const boosted = units.update(initial, input.source, setAttackContribution({
        id: "attack", group: null, value: [modifier({ addition: 20 })],
    }));
    const hit = normalAttack(boosted, input);
    assert.equal(hit.value.type, "APPLIED");
    assert.equal(input.target.get(hit.state).vitality.health.hp, 940);
    assert.deepEqual(requests[0].parameters.attack, { power: 60, multiplier: 1, addition: 0 });
    assert.equal(requests[0].killer, input.source);
    assert.equal(requests[0].applyWay, "MELEE");

    const withdrawn = units.remove(boosted, input.source, { reason: "RETREAT" });
    const missingSource = normalAttack(withdrawn, input);
    assert.equal(missingSource.value.type, "REJECTED");
    assert.equal(missingSource.state, withdrawn);
    const invalidTarget = normalAttack(boosted, { ...input, target: units.ref(bare) });
    assert.equal(invalidTarget.value.type, "REJECTED");
    assert.equal(invalidTarget.state, boosted);
    assert.equal(requests.length, 1);
});
