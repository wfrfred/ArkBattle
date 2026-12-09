// Contract: [resource](../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hp } from "../../../dist/core/battle/resource/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { ref, remove, removing } from "../../../dist/core/unit/index.js";
import { vitality } from "../../helpers/attribute.js";
import { battle, get } from "../../helpers/battle.js";

function participants() {
    const state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: Hooks.empty(), vitality: vitality(1000) }, position: [1, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "killer", hooks: Hooks.empty() }, position: [2, 0] },
    ]);
    return { state, source: ref(get(state, 0)), target: ref(get(state, 1)), killer: ref(get(state, 2)) };
}

test("HP damage requests fill neutral calculation defaults for penetrating and nonpenetrating formulas", () => {
    const { source, target } = participants();
    for (const type of ["PHYSICAL", "TRUE"]) {
        const request = hp.damage.createRequest({
            source, target, attackHit: "HIT", applyWay: "RANGED", parameters: { type, attack: { power: 120 } },
        });
        assert.deepEqual(request, {
            source, killer: source, target, attackHit: "HIT", applyWay: "RANGED",
            attackType: "NORMAL", nature: "DAMAGE", hitRecovery: true,
            parameters: {
                type,
                attack: { power: 120, multiplier: 1, addition: 0 },
                ...(type === "PHYSICAL" ? { penetration: { fixed: 0, proportional: 0 } } : {}),
            },
        });
        assert.strictEqual(request.killer, source);
    }
});

test("HP damage requests preserve explicit policies and independent partial formula overrides", () => {
    const { source, target, killer } = participants();
    const input = Object.freeze({
        source, target, killer, attackHit: "HIT_FAILED", applyWay: "ALL", attackType: "BUFF", nature: "LOSS", hitRecovery: false,
        parameters: Object.freeze({
            type: "PHYSICAL",
            attack: Object.freeze({ power: 0, multiplier: 0, addition: 35 }),
            penetration: Object.freeze({ fixed: 25 }),
        }),
    });
    const request = hp.damage.createRequest(input);
    assert.deepEqual(request, {
        source, target, killer, attackHit: "HIT_FAILED", applyWay: "ALL", attackType: "BUFF", nature: "LOSS", hitRecovery: false,
        parameters: {
            type: "PHYSICAL",
            attack: { power: 0, multiplier: 0, addition: 35 },
            penetration: { fixed: 25, proportional: 0 },
        },
    });
    assert.strictEqual(request.killer, killer);

    const arts = hp.damage.createRequest({
        source, target, killer: null, attackHit: null, applyWay: "MELEE", nature: "ENVIRONMENT",
        parameters: { type: "ARTS", attack: { power: 100, addition: -10 }, penetration: { proportional: 0.4 } },
    });
    assert.equal(arts.killer, null);
    assert.deepEqual(arts.parameters, {
        type: "ARTS", attack: { power: 100, multiplier: 1, addition: -10 },
        penetration: { fixed: 0, proportional: 0.4 },
    });

    const sourceless = hp.damage.createRequest({
        source: null, target, attackHit: null, applyWay: "NONE", parameters: { type: "TRUE", attack: { power: 7 } },
    });
    assert.equal(sourceless.source, null);
    assert.equal(sourceless.killer, null);
});

test("explicit damage inputs keep independent source and killer identities through settlement", () => {
    const requests = [];
    let outputCalls = 0;
    const initial = battle([
        { hooks: Hooks.empty(), initial: {}, position: [0, 0], definition: {
            id: "source", hooks: Hooks.empty()
                .set(hp.damage.output, {
                    id: "bonus", priority: 0,
                    invoke(state, _context, amount) {
                        outputCalls++;
                        return { state, value: amount + 10 };
                    },
                })
                .set(removing, {
                    id: "ending", priority: 0,
                    invoke(state) {
                        assert.equal(source.get(state).lifecycle, "ENDING");
                        return { state: hit(state, source, source, 50).state, value: undefined };
                    },
                }),
        } },
        { hooks: Hooks.empty(), initial: {}, position: [1, 0], definition: {
            id: "target", vitality: vitality(1000), hooks: Hooks.empty().set(hp.damage.targetApplied, {
                id: "observe-request", priority: 0,
                invoke(state, { request }) {
                    requests.push(request);
                    return { state, value: undefined };
                },
            }),
        } },
    ]);
    const source = ref(get(initial, 0));
    const target = ref(get(initial, 1));
    function hit(state, identity, killer, power) {
        const request = hp.damage.createRequest({
            source: identity, killer, target, attackHit: null, applyWay: "RANGED",
            parameters: { type: "PHYSICAL", attack: { power, multiplier: 2 } },
        });
        return hp.damage.applyDamage(request, hp.damage.calculateDamage(state, request, null), null);
    }
    const active = hit(initial, source, source, 50);
    assert.equal(target.get(active.state).vitality.health.hp, 890);
    const removed = remove(initial, source, { reason: "SCRIPT" });
    assert.equal(source.get(removed), undefined);
    assert.equal(target.get(removed).vitality.health.hp, 900);
    const historicalKiller = hit(removed, null, source, 40);
    assert.equal(target.get(historicalKiller.state).vitality.health.hp, 820);
    assert.equal(outputCalls, 1);
    assert.deepEqual(requests.map(request => [request.source, request.killer]), [
        [source, source], [source, source], [null, source],
    ]);
});
