// Contract: [Projectile](../../../docs/architecture/projectile.md#7-命中与内容状态).
import assert from "node:assert/strict";
import { test } from "node:test";
import { projectileAttack, resolveAttackSource } from "../../../dist/content/common/output.js";
import { output, targetApplied } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import { setAttackContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { fixtureBattle, initialize } from "../../helpers/unit.js";

test("ordinary projectile attack reads an ENDING source until unregistration, without its ordinary output hooks", () => {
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
                id: "projectile-while-ending", priority: 0,
                invoke(state) {
                    assert.equal(source.get(state).lifecycle, "ENDING");
                    assert.deepEqual(resolveAttackSource(state, source, cachedAttack), { source, power: 60 });
                    return { state: hit(state).state, value: undefined };
                },
            }) },
    });
    const source = units.ref(attacker);
    const cachedAttack = 40;
    const hit = state => projectileAttack(state, {
        source, target: targetRef, type: "PHYSICAL", cachedAttack, multiplier: 2,
    });
    const initial = units.add(units.add(fixtureBattle(), attacker), target);
    const boosted = units.update(initial, source, setAttackContribution({
        id: "after-launch", group: null, value: [modifier({ addition: 20 })],
    }));

    const active = hit(boosted);
    assert.equal(active.value.type, "APPLIED");
    assert.equal(targetRef.get(active.state).vitality.health.hp, 870);

    const removed = units.remove(boosted, source, { reason: "SCRIPT" });
    assert.equal(source.get(removed), undefined);
    assert.equal(targetRef.get(removed).vitality.health.hp, 880);
    assert.deepEqual(resolveAttackSource(removed, source, cachedAttack), { source: null, power: 40 });
    assert.deepEqual(resolveAttackSource(removed, null, cachedAttack), { source: null, power: 40 });
    const absent = hit(removed);
    assert.equal(absent.value.type, "APPLIED");
    assert.equal(targetRef.get(absent.state).vitality.health.hp, 800);
    assert.equal(outputCalls, 1);

    assert.deepEqual(requests.map(request => ({
        source: request.source, killer: request.killer, power: request.parameters.attack.power,
        multiplier: request.parameters.attack.multiplier, attackType: request.attackType,
        nature: request.nature, applyWay: request.applyWay, hitRecovery: request.hitRecovery,
    })), [
        { source, killer: source, power: 60, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
        { source, killer: source, power: 60, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
        { source: null, killer: null, power: 40, multiplier: 2, attackType: "NORMAL", nature: "DAMAGE", applyWay: "RANGED", hitRecovery: true },
    ]);
});
