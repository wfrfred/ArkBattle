// Contract: [resource](../../../../../docs/architecture/resource.md).
import { attribute as defineAttribute, vitality as defineVitality, elemental as defineElemental } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { Hooks, key } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import { update, remove } from "../../../dist/core/unit/operations.js";
import { advanceActions } from "../../../dist/core/battle/step.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../../dist/core/battle/resource/hp/decrease.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as hpHealing from "../../../dist/core/battle/resource/hp/healing/index.js";
import * as hpIncrease from "../../../dist/core/battle/resource/hp/increase.js";
import * as hpAdjustment from "../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as epHealing from "../../../dist/core/battle/resource/ep/healing/index.js";
import * as vitality from "../../../dist/core/unit/capability/vitality/index.js";
import * as modifier from "../../../dist/core/common/modifier.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { dodge, invincible, invincibleHpDamageRestriction } from "../../../dist/core/effects/protection/index.js";
import * as rng from "../../../dist/core/common/rng.js";
import * as presence from "../../../dist/core/unit/capability/presence/index.js";
import { allyBursts } from "../../../dist/core/effects/elemental/index.js";
import { effectInitial } from "../../helpers/effect.js";

function damageRequest(source, target, power, type = "TRUE", penetration = { fixed: 0, proportional: 0 }) {
    const attack = { power, multiplier: 1, addition: 0 };
    return {
        source, killer: source, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true,
        parameters: type === "PHYSICAL" || type === "ARTS"
            ? { type, attack, penetration }
            : { type, attack },
    };
}

const healingRequest = (source, target, power) => ({
    source, target, parameters: { power, multiplier: 1 },
});

test("HOOK-02: exclusions are local to each operation and match a key or one ID across its hosts", () => {
    const formulaCalls = [];
    const receptions = [];
    let expanded = false;
    const completions = [];
    const completion = (host, id) => ({
        priority: 0,
        id,
        invoke(state) { completions.push(`${host}:${id}`); return { state, value: undefined }; },
    });
    const receiving = host => ({
        priority: 0,
        id: "receive",
        invoke(state, _context, current) {
            receptions.push(host);
            return { state, value: current.type === "NORMAL" ? { ...current, amount: current.amount + 3 } : current };
        },
    });
    const sourceHooks = Hooks.empty()
        .set(hpDamage.sourceFormula, {
            priority: 0,
            id: "formula",
            invoke(state, _context, current) { formulaCalls.push("source"); return { state, value: current }; },
        })
        .set(hpDamage.sourceOutput, {
            priority: 0,
            id: "boost",
            accepts() { formulaCalls.push("boost-accepts"); return true; },
            invoke(state, _context, current) { formulaCalls.push("boost"); return { state, value: current + 100 }; },
        })
        .set(hpDamage.sourceOutput, {
            priority: 0,
            id: "keep",
            invoke(state, _context, current) { formulaCalls.push("keep"); return { state, value: current + 1 }; },
        })
        .set(hpDecrease.settling, receiving("source"))
        .set(hpDecrease.settling, {
            priority: 0,
            id: "nested",
            invoke(state, _context, pending) {
                const inner = damageRequest(null, units.ref(get(state, 2)), 5);
                return { state: hpDamage.deal(state, inner).state, value: pending };
            },
        })
        .set(hpDamage.completed, completion("source", "shared"))
        .set(hpDamage.completed, completion("source", "kept"));
    const targetHooks = Hooks.empty()
        .set(hpDamage.targetFormula, {
            priority: 0,
            id: "formula",
            invoke(state, _context, current) {
                formulaCalls.push("target");
                return { state, value: { ...current, attack: { ...current.attack, power: current.attack.power * 2 } } };
            },
        })
        .set(hpDamage.beforeReceive, {
            priority: 0,
            id: "receive",
            invoke(state, { request: { target } }, current) {
                receptions.push("before");
                if (!expanded) {
                    expanded = true;
                    const late = stage => ({
                        priority: 0,
                        id: "late",
                        invoke(next, _context, pending) {
                            receptions.push(stage);
                            return { state: next, value: pending };
                        },
                    });
                    state = update(state, target, units.compose(
                        units.setHook(hpDamage.beforeReceive, late("late-before")),
                        units.setHook(hpDecrease.receiving, late("late-receiving")),
                    ));
                }
                return {
                    state,
                    value: current.type === "NORMAL" ? { ...current, amount: current.amount + 2 } : current,
                };
            },
        })
        .set(hpDecrease.receiving, receiving("outer"))
        .set(hpDamage.completed, completion("target", "shared"))
        .set(hpDamage.completed, completion("target", "kept"));
    const vitality = defineVitality(1000);
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: sourceHooks }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: targetHooks, vitality }, position: [1, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "nested-target", vitality, hooks: Hooks.empty()
            .set(hpDecrease.receiving, receiving("nested"))
            .set(hpDamage.completed, completion("nested", "shared")),
        }, position: [2, 0] },
    ]);
    const request = damageRequest(units.ref(get(state, 0)), units.ref(get(state, 1)), 10);
    const formulated = hpDamage.formula(state, request, request.source, {
        exclude: [[hpDamage.targetFormula, null], [hpDamage.sourceOutput, null]],
    });
    const first = hpDamage.output(formulated, {
        exclude: [[hpDamage.sourceOutput, "boost"], [hpDamage.beforeReceive, null], [hpDecrease.receiving, null]],
    });
    assert.equal(first.value.initial.amount, 11);
    assert.deepEqual(formulaCalls, ["source", "keep"]);
    const applied = hpDamage.apply(first);
    assert.equal(applied.value.application.hpLoss, 19);
    assert.deepEqual(receptions, ["before", "outer", "late-receiving", "source", "nested"]);
    assert.deepEqual(completions, ["nested:shared", "target:shared", "target:kept", "source:shared", "source:kept"]);

    formulaCalls.length = receptions.length = completions.length = 0;
    const sameName = key(hpDamage.targetFormula.name);
    const second = hpDamage.output(hpDamage.formula(applied.state, request, request.source, { exclude: [[sameName, null]] }));
    assert.equal(second.value.initial.amount, 121);
    assert.deepEqual(formulaCalls, ["source", "target", "boost-accepts", "boost", "keep"]);
    const excluded = hpDamage.apply(second, {
        forbidden: new Set(),
        exclude: [[hpDecrease.receiving, null], [hpDecrease.settling, "receive"], [hpDamage.completed, "shared"]],
    });
    assert.equal(excluded.value.application.hpLoss, 123);
    assert.deepEqual(receptions, ["before", "late-before", "nested"]);
    assert.deepEqual(completions, ["nested:shared", "target:kept", "source:kept"]);

    receptions.length = completions.length = 0;
    const normal = hpDamage.apply({ ...second, state: excluded.state }, {
        forbidden: new Set(),
        exclude: [[hpDamage.beforeReceive, null], [hpDecrease.settling, null]],
    });
    assert.equal(normal.value.application.hpLoss, 124);
    assert.deepEqual(receptions, ["outer", "late-receiving"]);
    assert.deepEqual(completions, ["target:shared", "target:kept", "source:shared", "source:kept"]);
    assert.equal(get(normal.state, 2).vitality.health.hp, 984);

    receptions.length = 0;
    const counter = units.setHook(hpDecrease.receiving, {
        id: "retaliate", priority: 0,
        invoke(current, { request }, pending) {
            return { state: remove(current, request.source, { reason: "SCRIPT" }), value: pending };
        },
    });
    const departed = hpDamage.apply({ ...second, state: update(normal.state, request.target, counter) });
    assert.equal(departed.value.application.hpLoss, 126);
    assert.deepEqual(receptions, ["before", "late-before", "outer", "late-receiving"]);
});

const hitRecovery = {
    id: "hit-recovery", initialize: state => ({ state, value: {} }), activation: null,
    sp: { initial: 0, capacity: 5, recovery: { type: "HIT", amount: 1 }, recoverySpeed: defineAttribute(0), recoveryMultiplier: defineAttribute(1) },
};

test("APPLY-01: cancellation before immunity preserves its outcome and suppresses HIT until protection ends", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] }, vitality: defineVitality(100),
            skill: { definition: hitRecovery },
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    let protection;
    const receivedSp = [];
    let settlements = 0;
    state = update(
        state,
        target,
        units.compose(
            units.setHook(hpDamage.beforeReceive, {
                priority: 0,
                id: "enable-immunity",
                invoke(current, context, pending) {
                    const installed = effects.install(current, target, invincible, effectInitial);
                    protection = installed.value;
                    return {
                        state: installed.state,
                        value: hpDecrease.cancel(pending, "MISS", context.forbidden),
                    };
                },
            }),
            units.setHook(hpDecrease.receiving, {
                priority: 0,
                id: "receiving",
                invoke(current, _context, pending) {
                    receivedSp.push(get(current, 1).skill.sp.value);
                    return { state: current, value: pending };
                },
            }),
        ),
    );
    state = update(
        state,
        source,
        units.setHook(hpDecrease.settling, {
            priority: 0,
            id: "settle",
            invoke(current, _context, pending) {
                settlements++;
                return { state: current, value: pending };
            },
        }),
    );
    const request = damageRequest(source, target, 30);
    const missedAttack = { ...request, attackHit: "HIT_FAILED" };
    const result = hpDamage.deal(state, missedAttack);
    assert.equal(result.value.type, "CANCELLED");
    assert.deepEqual(result.value.received, { type: "CANCELLED", amount: 30, reason: "MISS" });
    assert.equal(get(result.state, 1).vitality.health.hp, 100);
    assert.equal(get(result.state, 1).skill.sp.value, 0);
    assert.deepEqual(receivedSp, []);
    assert.equal(settlements, 0);

    const rejected = hpDamage.apply(hpDamage.output(hpDamage.formula(state, missedAttack, missedAttack.source)), {
        exclude: [],
        forbidden: new Set(["MISS"]),
    });
    assert.equal(rejected.value.type, "REJECTED");
    assert.equal(get(rejected.state, 1).skill.sp.value, 0);
    assert.deepEqual(receivedSp, []);
    assert.equal(settlements, 0);

    state = update(rejected.state, target, units.removeHook(hpDamage.beforeReceive, "enable-immunity"));
    state = effects.remove(state, protection);
    const accepted = hpDamage.deal(state, request);
    assert.equal(accepted.value.application.hpLoss, 30);
    assert.equal(get(accepted.state, 1).skill.sp.value, 1);
    assert.deepEqual(receivedSp, [1]);
    assert.equal(settlements, 1);

    state = update(accepted.state, target, units.setHook(hpDamage.beforeReceive, {
        priority: 0,
        id: "zero-reception",
        invoke(current, _context, pending) {
            return {
                state: current,
                value: pending.type === "NORMAL" ? { ...pending, amount: 0 } : pending,
            };
        },
    }));
    const zeroed = hpDamage.deal(state, request);
    assert.equal(zeroed.value.type, "APPLIED");
    assert.equal(zeroed.value.application.hpLoss, 0);
    assert.equal(get(zeroed.state, 1).skill.sp.value, 1);
    assert.deepEqual(receivedSp, [1, 1]);
    assert.equal(settlements, 2);
});

test("a failed attack snapshot cancels before HIT and dodge, even after its source leaves", () => {
    const notifications = [];
    const targetHooks = Hooks.empty()
        .set(hpDamage.beforeReceive, {
            priority: 0, id: "before",
            invoke(state, _context, pending) {
                notifications.push(["before", pending.type]);
                return { state, value: pending };
            },
        })
        .set(hpDecrease.receiving, {
            priority: -100, id: "receiving",
            invoke(state, _context, pending) {
                notifications.push(["receiving", pending.reason]);
                return { state, value: pending };
            },
        })
        .set(hpDamage.completed, {
            priority: 0, id: "completed",
            invoke(state, { outcome }) {
                notifications.push(["completed", outcome.type]);
                return { state, value: undefined };
            },
        });
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: targetHooks, vitality: defineVitality(100), skill: { definition: hitRecovery },
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const attack = { ...damageRequest(source, target, 30, "PHYSICAL"), attackHit: "HIT_FAILED" };
    state = remove(state, source, { reason: "SCRIPT" });
    state = effects.install(state, target, dodge(1, ["PHYSICAL"]), effectInitial).state;
    const request = { ...attack, source: null };
    const apply = (request, forbidden = []) => hpDamage.apply(
        hpDamage.output(hpDamage.formula(state, request, request.source)), { exclude: [], forbidden: new Set(forbidden) },
    );

    const missed = apply(request, ["MISS"]);
    assert.deepEqual(missed.value.received, { type: "CANCELLED", amount: 30, reason: "HIT_FAILED" });
    assert.equal(target.get(missed.state).skill.sp.value, 0);
    assert.equal(missed.state.execution.rngState, state.execution.rngState);
    assert.deepEqual(notifications, [["before", "NORMAL"], ["receiving", "HIT_FAILED"], ["completed", "CANCELLED"]]);

    const evaded = apply(request, ["HIT_FAILED"]);
    assert.equal(evaded.value.received.reason, "MISS");
    assert.equal(evaded.state.execution.rngState, rng.next(state.execution.rngState).state);
    assert.equal(target.get(evaded.state).skill.sp.value, 1);

    const independent = apply({ ...request, attackHit: null }, ["MISS"]);
    assert.equal(independent.value.application.hpLoss, 30);
    const buff = apply({ ...request, attackType: "BUFF" }, ["MISS"]);
    assert.equal(buff.value.application.hpLoss, 30);

    state = update(state, target, units.setHook(hpDamage.beforeReceive, {
        priority: 0, id: "earlier-block",
        invoke(current, context, pending) {
            return { state: current, value: hpDecrease.cancel(pending, "BLOCKED", context.forbidden) };
        },
    }));
    assert.equal(apply(request).value.received.reason, "BLOCKED");
});

test("RESTRICTION-02: damage exemptions cover one mechanism through reentrant checks without leaking to nested damage", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] },
            vitality: defineVitality(100),
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = effects.install(state, target, invincible, effectInitial).state;
    state = effects.install(state, target, invincible, effectInitial).state;
    const separateMechanism = { allows: invincibleHpDamageRestriction.allows };
    state = update(state, target, vitality.setRestriction({ group: null, id: "separate", value: separateMechanism }));
    const request = damageRequest(source, target, 30);
    const options = { exclude: [], forbidden: new Set(), ignore: restriction => restriction === invincibleHpDamageRestriction };
    const rejected = hpDamage.apply(hpDamage.output(hpDamage.formula(state, request, request.source)), options);
    assert.equal(rejected.value.type, "REJECTED");
    assert.equal(get(rejected.state, 1).vitality.health.hp, 100);

    state = update(rejected.state, target, units.compose(
        vitality.removeRestriction("separate"),
        units.setHook(hpDecrease.receiving, {
            priority: 0,
            id: "protect-again",
            invoke(current, _context, pending) {
                return { state: effects.install(current, target, invincible, effectInitial).state, value: pending };
            },
        }),
    ));
    let nested;
    state = update(state, source, units.setHook(hpDecrease.settling, {
        priority: 0,
        id: "protect-and-nest",
        invoke(current, _context, pending) {
            current = effects.install(current, target, invincible, effectInitial).state;
            const next = damageRequest(source, target, 5);
            const applied = hpDamage.deal(current, next);
            nested = applied.value.type;
            return { state: applied.state, value: pending };
        },
    }));
    const accepted = hpDamage.apply(hpDamage.output(hpDamage.formula(state, request, request.source)), options);
    assert.equal(accepted.value.application.hpLoss, 30);
    assert.equal(nested, "REJECTED");
    assert.equal(get(accepted.state, 1).vitality.health.hp, 70);
    assert.equal(hpDamage.deal(accepted.state, request).value.type, "REJECTED");
    state = remove(accepted.state, target, { reason: "SCRIPT" });
    assert.equal(hpDamage.apply(hpDamage.output(hpDamage.formula(state, request, request.source)), { exclude: [], forbidden: new Set(), ignore: () => true }).value.type, "REJECTED");
});

test("APPLY-01: Settling uses updated health and passes the final amount to commit and Applied", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: Hooks.empty(), vitality: defineVitality(100) }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const preparation = damageRequest(null, target, 40);
    state = hpDamage.deal(state, preparation).state;
    const calls = [];
    let observed;
    let healingNotifications = 0;
    state = update(
        state,
        target,
        units.compose(
            units.compose(
                units.setHook(hpHealing.targetApplied, {
                    priority: 0,
                    id: "ordinary-healing",
                    invoke(current) {
                        healingNotifications++;
                        return { state: current, value: undefined };
                    },
                }),
                units.setHook(hpDecrease.receiving, {
                    priority: 0,
                    id: "larger-hp-pool",
                    invoke(current, _context, pending) {
                        calls.push("receiving");
                        return {
                            state: update(
                                current,
                                target,
                                vitality.setMaxHpContribution({
                                    group: null,
                                    id: "larger-hp",
                                    value: [modifier.create({ multiplier: 1 })],
                                }),
                            ),
                            value: pending,
                        };
                    },
                }),
            ),
            units.setHook(hpDamage.targetApplied, {
                priority: 0,
                id: "recover-after-commit",
                invoke(current, { received, application }) {
                    calls.push("targetApplied");
                    assert.equal(received.amount, 45);
                    observed = application;
                    const request = healingRequest(null, target, 10);
                    return {
                        state: hpHealing.heal(current, request).state,
                        value: undefined,
                    };
                },
            }),
        ),
    );
    state = update(
        state,
        source,
        units.compose(
            units.setHook(hpDecrease.settling, {
                priority: -1000,
                id: "bonus-above-130",
                invoke(current, _context, pending) {
                    calls.push("bonus");
                    const bonus = Math.max(0, target.get(current).vitality.health.hp - 130);
                    return { state: current, value: { ...pending, amount: pending.amount + bonus } };
                },
            }),
            units.setHook(hpDecrease.settling, {
                priority: 0,
                id: "recover-before-commit",
                invoke(current, _context, pending) {
                    calls.push("recover");
                    const request = healingRequest(null, target, 25);
                    return {
                        state: hpHealing.heal(current, request).state,
                        value: pending,
                    };
                },
            }),
            units.setHook(hpDamage.sourceApplied, {
                priority: 0,
                id: "observe-source",
                invoke(current, { received, application }) {
                    calls.push("sourceApplied");
                    assert.equal(received.amount, 45);
                    assert.deepEqual(application, observed);
                    return { state: current, value: undefined };
                },
            }),
        ),
    );
    const request = damageRequest(source, target, 30);
    const result = hpDamage.deal(state, request);
    assert.deepEqual(calls, ["receiving", "recover", "bonus", "targetApplied", "sourceApplied"]);
    assert.equal(result.value.received.amount, 45);
    assert.deepEqual(result.value.application, { before: { hp: 145, minusHp: 0 }, after: { hp: 100, minusHp: 0 }, hpLoss: 45, minusHpGain: 0 });
    assert.equal(get(result.state, 1).vitality.health.hp, 110);
    assert.equal(healingNotifications, 2);
});

test("APPLY-01: cancellation permissions retain recovery and reflection while only uncancelled work commits", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty(), vitality: defineVitality(100) }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: Hooks.empty(), vitality: defineVitality(100) }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const forbidden = new Set(["MISS", "BLOCKED"]);
    const receivingForbiddens = [];
    let settlements = 0;
    let applied = 0;
    const preparation = damageRequest(null, source, 40);
    state = hpDamage.deal(state, preparation).state;
    state = update(
        state,
        target,
        units.compose(
            units.compose(
                units.setHook(hpDecrease.receiving, {
                    id: "evade",
                    priority: 10,
                    invoke(current, context, pending) {
                        receivingForbiddens.push(context.forbidden);
                        const recovery = healingRequest(null, source, 6);
                        current = hpHealing.heal(current, recovery).state;
                        const next = hpDecrease.cancel(pending, "MISS", context.forbidden);
                        if (context.forbidden.has("MISS")) {
                            assert.equal(next, pending);
                            assert.equal(next.type, "NORMAL");
                        }
                        return { state: current, value: next };
                    },
                }),
                units.setHook(hpDecrease.receiving, {
                    priority: 0,
                    id: "reflect",
                    invoke(current, context, pending) {
                        assert.equal(context.forbidden, receivingForbiddens.at(-1));
                        let next;
                        if (pending.type === "CANCELLED") {
                            assert.equal(pending.reason, "MISS");
                            next = hpDecrease.cancel(pending, "BLOCKED", context.forbidden);
                            assert.equal(next, pending);
                        } else {
                            const fixed = hpDecrease.fix(pending);
                            next = hpDecrease.cancel(fixed, "BLOCKED", context.forbidden);
                            assert.equal(next, fixed);
                            assert.equal(next.type, "FIXED");
                        }
                        const reflection = damageRequest(target, source, 10);
                        return {
                            state: hpDamage.deal(current, reflection).state,
                            value: next,
                        };
                    },
                }),
            ),
            units.setHook(hpDamage.targetApplied, {
                priority: 0,
                id: "applied",
                invoke(current, context) {
                    assert.equal(context.forbidden, receivingForbiddens.at(-1));
                    applied++;
                    return { state: current, value: undefined };
                },
            }),
        ),
    );
    state = update(
        state,
        source,
        units.compose(
            units.setHook(hpDecrease.settling, {
                priority: 0,
                id: "block",
                invoke(current, context, pending) {
                    assert.equal(context.forbidden, receivingForbiddens.at(-1));
                    assert.equal(pending.type, "FIXED");
                    settlements++;
                    return { state: current, value: hpDecrease.cancel(pending, "BLOCKED", context.forbidden) };
                },
            }),
            units.setHook(hpDecrease.receiving, {
                priority: 0,
                id: "observe-reflection",
                invoke(current, context, pending) {
                    assert.notEqual(context.forbidden, receivingForbiddens.at(-1));
                    assert.equal(context.forbidden.size, 0);
                    return { state: current, value: pending };
                },
            }),
        ),
    );
    const request = damageRequest(source, target, 20);
    const result = hpDamage.deal(state, request);
    assert.deepEqual(result.value, { type: "CANCELLED", received: { type: "CANCELLED", amount: 20, reason: "MISS" } });
    assert.equal(get(result.state, 0).vitality.health.hp, 56);
    assert.equal(get(result.state, 1).vitality.health.hp, 100);
    assert.equal(settlements, 0);
    assert.equal(applied, 0);
    assert.equal(receivingForbiddens[0].size, 0);

    const accepted = hpDamage.apply(hpDamage.output(hpDamage.formula(result.state, request, request.source)), { exclude: [], forbidden });
    assert.equal(accepted.value.type, "APPLIED");
    assert.equal(accepted.value.received.type, "FIXED");
    assert.equal(accepted.value.application.hpLoss, 20);
    assert.equal(get(accepted.state, 0).vitality.health.hp, 52);
    assert.equal(get(accepted.state, 1).vitality.health.hp, 80);
    assert.equal(settlements, 1);
    assert.equal(applied, 1);
    assert.equal(receivingForbiddens[1], forbidden);

    let earlyForbidden;
    state = update(accepted.state, target, units.setHook(hpDamage.beforeReceive, {
        priority: 0,
        id: "cancel-before",
        invoke(current, context, pending) {
            earlyForbidden = context.forbidden;
            return { state: current, value: hpDecrease.cancel(pending, "MISS", context.forbidden) };
        },
    }));
    const independent = hpDamage.deal(state, request);
    assert.equal(independent.value.type, "CANCELLED");
    assert.equal(independent.value.received.reason, "MISS");
    assert.equal(get(independent.state, 0).vitality.health.hp, 48);
    assert.equal(get(independent.state, 1).vitality.health.hp, 80);
    assert.equal(receivingForbiddens[2].size, 0);
    assert.equal(receivingForbiddens[2], earlyForbidden);
    assert.notEqual(receivingForbiddens[2], receivingForbiddens[0]);
    assert.notEqual(receivingForbiddens[2], forbidden);
    assert.equal(settlements, 1);
    assert.equal(applied, 1);
});

test("APPLY-01: each round rechecks eligibility after observing cancellation", () => {
    const observed = [];
    const protect = {
        id: "protect", priority: 0,
        invoke(state, { request }, pending) {
            const restriction = { id: "immune", group: null, value: { allows: () => false } };
            return { state: update(state, request.target, vitality.setRestriction(restriction)), value: pending };
        },
    };
    const sourceHooks = Hooks.empty()
        .set(hpDecrease.settling, protect)
        .set(hpDecrease.settling, {
            id: "interrupt", priority: -1,
            invoke(state, context, pending) {
                return { state, value: hpDecrease.cancel(pending, "INTERRUPT", context.forbidden) };
            },
        })
        .set(hpDecrease.settling, {
            id: "observe", priority: -2,
            invoke(state, _context, pending) {
                observed.push(`settling:${pending.type}`);
                return { state, value: pending };
            },
        });
    const targetHooks = Hooks.empty()
        .set(hpDecrease.receiving, protect)
        .set(hpDamage.completed, {
            id: "completed", priority: 0,
            invoke(state, { outcome }) {
                observed.push(`completed:${outcome.type}`);
                return { state, value: undefined };
            },
        })
        .set(hpDamage.targetApplied, { id: "applied", priority: 0, invoke: () => assert.fail("unexpected Applied") });
    const state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: sourceHooks }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: targetHooks, vitality: defineVitality(100) }, position: [1, 0] },
    ]);
    const request = damageRequest(units.ref(get(state, 0)), units.ref(get(state, 1)), 20);
    const prepared = hpDamage.output(hpDamage.formula(state, request, request.source));
    assert.equal(hpDamage.apply(prepared).value.type, "UNAVAILABLE");
    assert.deepEqual(observed, ["completed:UNAVAILABLE"]);

    const exclude = [[hpDecrease.receiving, null]];
    const protectedHit = hpDamage.apply(prepared, { exclude, forbidden: new Set(["INTERRUPT"]) });
    assert.equal(protectedHit.value.type, "UNAVAILABLE");
    assert.equal(request.target.get(protectedHit.state).vitality.health.hp, 100);
    const cancelled = hpDamage.apply(prepared, { exclude, forbidden: new Set() });
    assert.deepEqual(observed, [
        "completed:UNAVAILABLE",
        "settling:NORMAL", "completed:UNAVAILABLE",
        "settling:CANCELLED", "completed:CANCELLED",
    ]);
    assert.deepEqual(cancelled.value, { type: "CANCELLED", received: { type: "CANCELLED", amount: 20, reason: "INTERRUPT" } });
    assert.equal(request.target.get(cancelled.state).vitality.health.hp, 100);
    assert.deepEqual(cancelled.state.events.slice(state.events.length).map(({ type, amount }) => [type, amount]), [["DAMAGE", 0]]);
    assert.equal(hpDamage.deal(cancelled.state, request).value.type, "REJECTED");
});

test("APPLY-02: HP zero output rejects while excess receiving reduction still commits and notifies", () => {
    const calls = [];
    let committedReport;
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source-without-vitality", hooks: Hooks.empty().set(hpDamage.sourceOutput, {
            priority: 0,
            id: "strong-output", invoke(current, _context, amount) { calls.push("output"); return { state: current, value: amount * 2 }; },
        }) }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target",
            vitality: defineVitality(100),
            hooks: Hooks.empty().set(vitality.lossCommitted, {
                priority: 0,
                id: "observe-committed",
                invoke(current, { application }) {
                    calls.push("committed");
                    committedReport = application;
                    assert.deepEqual(application, {
                        before: { hp: 100, minusHp: 0 }, after: { hp: 100, minusHp: 0 }, hpLoss: 0, minusHpGain: 0,
                    });
                    return { state: current, value: undefined };
                },
            }),
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = update(
        state,
        target,
        units.compose(
            units.setHook(hpDecrease.receiving, {
                priority: 0,
                id: "absorb",
                invoke: (current, _context, pending) => ({
                    state: current,
                    value: { ...pending, amount: pending.amount - 100 },
                }),
            }),
            units.setHook(hpDamage.targetApplied, {
                priority: 0,
                id: "target",
                invoke(current, { received, application }) {
                    assert.equal(received.amount, 0);
                    assert.equal(application, committedReport);
                    calls.push("targetApplied");
                    return { state: current, value: undefined };
                },
            }),
        ),
    );
    state = update(
        state,
        source,
        units.compose(
            units.setHook(hpDecrease.settling, {
                priority: 0,
                id: "reduce",
                invoke(current, _context, pending) {
                    assert.equal(pending.amount, 0);
                    calls.push("settling");
                    return { state: current, value: { ...pending, amount: pending.amount - 1 } };
                },
            }),
            units.setHook(hpDamage.sourceApplied, {
                priority: 0,
                id: "source",
                invoke(current, { received, application }) {
                    assert.equal(received.amount, 0);
                    assert.equal(application, committedReport);
                    calls.push("sourceApplied");
                    return { state: current, value: undefined };
                },
            }),
        ),
    );
    const zeroDamage = damageRequest(source, target, 0);
    assert.throws(() => hpDamage.apply({
        state, request: zeroDamage,
        value: { basis: { type: "TRUE", power: 0 }, initial: { type: "NORMAL", amount: -1 } },
    }), RangeError);
    assert.equal(hpDamage.deal(state, zeroDamage).value.type, "REJECTED");
    assert.deepEqual(calls, ["output"]);
    calls.length = 0;
    const positiveDamage = damageRequest(source, target, 10);
    const absorbed = hpDamage.deal(state, positiveDamage);
    assert.equal(absorbed.value.type, "APPLIED");
    assert.equal(absorbed.value.received.amount, 0);
    assert.equal(absorbed.value.application.hpLoss, 0);
    assert.equal(absorbed.value.killed, false);
    assert.equal(get(absorbed.state, 1).vitality.health.hp, 100);
    assert.deepEqual(calls, ["output", "settling", "committed", "targetApplied", "sourceApplied"]);

    calls.length = 0;
    state = update(absorbed.state, target, units.setHook(vitality.lossCommitted, {
        priority: 0,
        id: "observe-committed",
        invoke(current, { request, application }) {
            calls.push("committed");
            committedReport = application;
            return { state: remove(current, request.target, { reason: "SCRIPT" }), value: undefined };
        },
    }));
    const departed = hpDamage.deal(state, positiveDamage);
    assert.equal(departed.value.type, "APPLIED");
    assert.equal(departed.value.application, committedReport);
    assert.deepEqual(departed.value.application, absorbed.value.application);
    assert.equal(departed.value.killed, false);
    assert.equal(get(departed.state, 1), undefined);
    assert.deepEqual(calls, ["output", "settling", "committed", "sourceApplied"]);
});

test("HP-05/06: LOSS applies against an invincible absent target without HIT recovery", () => {
    const resource = {
        id: "hit-recovery", initialize: state => ({ state, value: {} }), activation: null,
        sp: { initial: 0, capacity: 5, recovery: { type: "HIT", amount: 1 }, recoverySpeed: defineAttribute(0), recoveryMultiplier: defineAttribute(1) },
    };
    let appliedLoss = false;
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "target", presence: {}, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0, -2, 2), restrictions: [] },
        vitality: defineVitality(35),
        skill: { definition: resource },
        hooks: Hooks.empty().set(hpDamage.targetApplied, {
            priority: 0,
            id: "observe-loss",
            invoke(current, { request }) {
                assert.equal(request.target.get(current).skill.sp.value, 0);
                appliedLoss = true;
                return { state: current, value: undefined };
            },
        }),
    }, position: [1, 0] }]);
    const target = units.ref(get(state, 0));
    state = effects.install(state, target, invincible, effectInitial).state;
    state = update(state, target, presence.disappear());
    const request = { ...damageRequest(null, target, 40), attackType: "NONE", nature: "LOSS" };
    const applied = hpDamage.deal(state, request);
    assert.equal(applied.value.type, "APPLIED");
    assert.equal(applied.value.application.hpLoss, 35);
    assert.equal(target.get(applied.state), undefined);
    assert.equal(appliedLoss, true);
});

test("EP damage and healing commit source adjustments without reversing negative healing", () => {
    const reduce = {
        id: "reduce", priority: 0,
        invoke(state, _context, pending) {
            return { state, value: { ...pending, amount: pending.amount - 20 } };
        },
    };
    const hooks = Hooks.empty().set(epDamage.settling, reduce).set(epHealing.settling, reduce);
    const state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(), elemental: defineElemental(allyBursts),
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const damage = epDamage.deal(state, {
        source, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 100 },
    });
    assert.equal(damage.value.received.amount, 80);
    assert.equal(damage.value.application.epLoss, 80);
    const healing = epHealing.heal(damage.state, { source, target, parameters: { power: 10 } });
    assert.equal(healing.value.received.amount, 0);
    assert.equal(healing.value.application.epGain.NEURAL, 0);
    assert.equal(target.get(healing.state).elemental.ep.NEURAL, 920);
});

test("EP-05: environmental EP can be cancelled by a nature-specific immunity hook", () => {
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "environmental-ep-target",
        elemental: {
            ...defineElemental(allyBursts),
            elementResistance: defineAttribute(50, 0, 100),
        },
        hooks: Hooks.empty(),
    }, position: [0, 0] }]);
    const target = units.ref(get(state, 0));
    const environment = {
        source: null, target, attackType: "NONE", applyWay: "NONE", nature: "ENVIRONMENT",
        parameters: { type: "EROSION", power: 100 },
    };
    const unprotected = epDamage.deal(state, environment);
    assert.equal(unprotected.value.type, "APPLIED");
    assert.equal(unprotected.value.application.epLoss, 50);
    state = update(unprotected.state, target, units.setHook(epDamage.beforeReceive, {
        priority: 0,
        id: "environment-immunity",
        accepts: (_current, { request }) => request.nature === "ENVIRONMENT",
        invoke: (current, context, pending) => ({
            state: current,
            value: epDamage.cancel(pending, "UNHURTABLE", context.forbidden),
        }),
    }));
    const ordinary = { ...environment, nature: "DAMAGE" };
    const accepted = epDamage.deal(state, ordinary);
    assert.equal(accepted.value.type, "APPLIED");
    assert.equal(accepted.value.application.epLoss, 50);
    const immune = epDamage.deal(accepted.state, environment);
    assert.equal(immune.value.type, "CANCELLED");
    assert.equal(immune.value.received.reason, "UNHURTABLE");
    assert.equal(get(immune.state, 0).elemental.ep.EROSION, 900);
    const prepared = epDamage.output(epDamage.formula(immune.state, environment, environment.source));
    const bypassed = epDamage.apply(prepared, {
        forbidden: new Set(),
        exclude: [[epDamage.beforeReceive, "environment-immunity"]],
    });
    assert.equal(bypassed.value.type, "APPLIED");
    assert.equal(bypassed.value.application.epLoss, 50);
    assert.equal(get(bypassed.state, 0).elemental.ep.EROSION, 850);
});

test("HP-03: Applied can recover zero HP and preserve blocking before death confirmation", () => {
    let prepared = false;
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "guard", hooks: Hooks.empty(), vitality: defineVitality(40),
            blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
        }, position: [2, 1] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "enemy", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [2.2, 1] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const enemy = units.ref(get(state, 2));
    state = blocking.acquire(state, target, enemy);
    const calls = [];
    state = update(
        state,
        target,
        units.setHook(hpDamage.targetApplied, {
            priority: 0,
            id: "target-observer",
            invoke(current) {
                calls.push([
                    "target",
                    get(current, 1).vitality.health.hp,
                    get(current, 1).lifecycle,
                    blocking.blockerOf(current, enemy).id,
                ]);
                assert.equal(vitality.isAlive(get(current, 1)), false);
                const zeroRecovery = vitality.increaseHp(current, target, 0);
                assert.equal(zeroRecovery.state, current);
                assert.deepEqual(zeroRecovery.value, {
                    before: { hp: 0, minusHp: 0 }, after: { hp: 0, minusHp: 0 },
                    hpGain: 0, minusHpLoss: 0, overflow: 0,
                });
                const recovery = healingRequest(null, target, 20);
                const attempted = hpHealing.heal(zeroRecovery.state, recovery);
                assert.equal(attempted.value.type, "REJECTED");
                const resumed = advanceActions(attempted.state);
                assert.equal(get(resumed, 1)?.lifecycle, "ACTIVE");
                return { state: resumed, value: undefined };
            },
        }),
    );
    state = update(
        state,
        source,
        units.setHook(hpDamage.sourceApplied, {
            priority: 0,
            id: "source-observer",
            invoke(current) {
                calls.push([
                    "source",
                    get(current, 1).vitality.health.hp,
                    get(current, 1).lifecycle,
                    blocking.blockerOf(current, enemy).id,
                ]);
                assert.equal(vitality.isAlive(get(current, 1)), false);
                return { state: current, value: undefined };
            },
        }),
    );
    state = update(state, source, units.setHook(hpDecrease.targetKilled, {
        priority: 0,
        id: "kill-reward",
        invoke() { assert.fail("the excluded death response must not run"); },
    }));
    state = update(state, target, units.setHook(units.removing, {
        priority: 0,
        id: "kill-reward",
        invoke(current, departure) {
            assert.equal(departure.reason, "DEATH");
            assert.deepEqual(departure.killer, source);
            prepared = true;
            return { state: current, value: undefined };
        },
    }));
    const request = damageRequest(source, target, 100);
    const result = hpDamage.apply(hpDamage.output(hpDamage.formula(state, request, request.source)), {
        forbidden: new Set(),
        exclude: [[hpDecrease.targetKilled, "kill-reward"]],
    });
    assert.deepEqual(calls, [["target", 0, "ACTIVE", 1], ["source", 0, "ACTIVE", 1]]);
    assert.deepEqual(result.value.application, { before: { hp: 40, minusHp: 0 }, after: { hp: 0, minusHp: 0 }, hpLoss: 40, minusHpGain: 0 });
    assert.equal(result.value.killed, true);
    assert.equal(prepared, true);
    assert.equal(get(result.state, 1), undefined);
    assert.equal(get(result.state, 2).blockable.relation, null);

    const rescuing = update(state, source, units.setHook(hpDamage.sourceApplied, {
        priority: 0,
        id: "rescue-target",
        invoke(current) {
            assert.equal(get(current, 1).vitality.health.hp, 0);
            return { state: vitality.increaseHp(current, target, 20).state, value: undefined };
        },
    }));
    const rescued = hpDamage.deal(rescuing, request);
    assert.equal(rescued.value.killed, false);
    const guard = get(rescued.state, 1);
    assert.equal(guard.lifecycle, "ACTIVE");
    assert.equal(guard.vitality.health.hp, 20);
    assert.deepEqual(blocking.blockerOf(rescued.state, enemy), target);
});

test("KILL-02: nested damage owns its kill even while Lifetime defers the victim's final removal", () => {
    const reports = [];
    const departures = [];
    let leavingNotified = false;
    const observe = {
        priority: 0,
        id: "kill-result",
        invoke(current, { request, outcome }) {
            reports.push([request.source.id, outcome.killed]);
            return { state: current, value: undefined };
        },
    };
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "outer-source", hooks: Hooks.empty().set(hpDamage.completed, observe) }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(),
            vitality: defineVitality(40),
        }, position: [1, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "inner-source", hooks: Hooks.empty().set(hpDamage.completed, observe) }, position: [2, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "death-attribution", hooks: Hooks.empty() }, position: [3, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const otherSource = units.ref(get(state, 2));
    const killer = units.ref(get(state, 3));
    state = update(state, killer, units.compose(
        units.setHook(hpDecrease.targetKilled, {
            id: "start-leaving", priority: 1,
            invoke(current, departure) {
                departures.push(["killed", departure.killer.id]);
                return { state: remove(current, killer, { reason: "SCRIPT" }), value: undefined };
            },
        }),
        units.setHook(hpDecrease.targetKilled, {
            priority: 0,
            id: "fact-after-leaving",
            invoke(current) {
                assert.equal(get(current, killer.id).lifecycle, "ENDING");
                leavingNotified = true;
                return { state: current, value: undefined };
            },
        }),
    ));
    state = update(state, target, units.compose(
        units.setHook(units.removing, {
            priority: 0,
            id: "preserve-first-death",
            invoke(current, departure) {
                assert.deepEqual(departure.killer, killer);
                departures.push(["prepare", departure.killer.id]);
                return {
                    state: remove(current, target, { reason: "DEATH", killer: source }),
                    value: undefined,
                };
            },
        }),
        units.setHook(units.removed, {
            priority: 0,
            id: "preserve-first-death",
            invoke(current, departure) {
                departures.push(["leave", departure.killer.id]);
                return { state: current, value: undefined };
            },
        }),
    ));
    let nested;
    let outer;
    state = update(state, source, units.setHook(hpDamage.sourceApplied, {
        priority: 0,
        id: "additional-damage",
        invoke(current) {
            const request = { ...damageRequest(otherSource, target, 40), killer };
            nested = hpDamage.deal(current, request);
            assert.equal(get(nested.state, target.id).lifecycle, "ENDING");
            return { state: nested.state, value: undefined };
        },
    }));
    const installed = effects.install(state, source, {
        id: "damage-on-end", group: null, initialize: () => ({}),
        onEnd(current) {
            const request = damageRequest(source, target, 10);
            outer = hpDamage.deal(current, request);
            assert.equal(get(outer.state, target.id).lifecycle, "ENDING");
            return outer.state;
        },
    }, effectInitial);
    state = effects.remove(installed.state, installed.value);

    assert.equal(nested.value.killed, true);
    assert.equal(outer.value.killed, false);
    assert.deepEqual(outer.value.application, { before: { hp: 40, minusHp: 0 }, after: { hp: 30, minusHp: 0 }, hpLoss: 10, minusHpGain: 0 });
    assert.deepEqual(reports, [[otherSource.id, true], [source.id, false]]);
    assert.deepEqual(departures, [["killed", killer.id], ["prepare", killer.id], ["leave", killer.id]]);
    assert.equal(leavingNotified, true);
    assert.equal(get(state, target.id), undefined);
});

test("KILL-02: damage started by Completed cannot change the already determined outer kill result", () => {
    let nested;
    let observed;
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(),
            vitality: defineVitality(40),
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = update(state, source, units.setHook(hpDamage.completed, {
        priority: 0,
        id: "late-damage",
        invoke(current, { outcome }) {
            observed = outcome;
            const request = damageRequest(null, target, 40);
            nested = hpDamage.deal(current, request);
            return { state: nested.state, value: undefined };
        },
    }));
    const request = damageRequest(source, target, 10);
    const result = hpDamage.deal(state, request);

    assert.equal(observed.killed, false);
    assert.equal(result.value.killed, false);
    assert.equal(nested.value.killed, true);
    assert.equal(get(result.state, target.id), undefined);
});

test("HP Healing accepts full resources and absent patients while damage requires presence", () => {
    const calls = [];
    const damageCommits = [];
    let state = battle([{ hooks: Hooks.empty(), initial: {}, definition: {
        id: "patient", presence: {},
        hooks: Hooks.empty().set(vitality.lossCommitting, {
            priority: 0,
            id: "observe-damage-commit",
            invoke(current, context, health) {
                damageCommits.push([context.previous.hp, health.hp]);
                return { state: current, value: health };
            },
        }),
        vitality: defineVitality(100.5),
        elemental: defineElemental(allyBursts, 15),
    }, position: [0, 0] }]);
    const target = units.ref(get(state, 0));
    assert.equal(get(state, 0).vitality.health.hp, 100.5);
    const observe = (hook, id) => units.setHook(hook, {
        priority: 0,
        id, invoke(current) { calls.push(id); return { state: current, value: undefined }; },
    });
    state = update(state, target, units.compose(
        units.setHook(hpIncrease.receiving, {
            priority: 0,
            id: "receive", invoke(current, _context, pending) {
                calls.push("receive");
                return { state: current, value: { ...pending, amount: pending.amount - 5 } };
            },
        }),
        units.setHook(hpIncrease.settling, {
            priority: 0,
            id: "settle", invoke(current, _context, pending) {
                calls.push("settle");
                return { state: current, value: { ...pending, amount: pending.amount - 5 } };
            },
        }),
        units.setHook(vitality.gainCommitting, {
            id: "commit", priority: 0,
            invoke(current, _context, health) {
                calls.push("commit");
                return { state: current, value: health };
            },
        }),
        units.compose(
            observe(hpHealing.targetApplied, "target"),
            units.compose(observe(hpHealing.sourceApplied, "source"), observe(hpHealing.completed, "completed")),
        ),
    ));
    const request = { source: target, target, parameters: { power: 25, multiplier: 2 } };
    const formulated = hpHealing.formula(state, request, request.source);
    const prepared = hpHealing.output(formulated);
    assert.deepEqual(prepared.value.initial, { type: "NORMAL", amount: 50 });
    assert.deepEqual(calls, []);
    const full = hpHealing.apply(prepared);
    assert.equal(full.value.type, "APPLIED");
    assert.equal(full.value.received.amount, 40);
    assert.deepEqual(full.value.application, { before: { hp: 100.5, minusHp: 0 }, after: { hp: 100.5, minusHp: 0 }, hpGain: 0, minusHpLoss: 0, overflow: 40 });
    assert.deepEqual(calls, ["receive", "settle", "commit", "target", "source", "completed"]);
    assert.equal(full.state.events.find(event => event.type === "HEAL").amount, 0);
    assert.deepEqual(damageCommits, []);

    const hpLoss = { source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true, killer: null, parameters: {
        type: "TRUE", attack: { power: 30, multiplier: 1, addition: 0 },
    } };
    const epLoss = { target, source: null, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 200 } };
    state = hpDamage.deal(full.state, hpLoss).state;
    state = epDamage.deal(state, epLoss).state;
    assert.equal(get(state, 0).vitality.health.hp, 70.5);
    assert.equal(get(state, 0).elemental.ep.NEURAL, 800);

    state = update(state, target, presence.disappear());
    assert.equal(hpDamage.deal(state, hpLoss).value.type, "REJECTED");
    assert.equal(epDamage.deal(state, epLoss).value.type, "REJECTED");
    const hpRestored = hpHealing.heal(state, request);
    assert.equal(hpRestored.value.application.hpGain, 30);
    assert.deepEqual(damageCommits, [[100.5, 70.5]]);
    const epRequest = { target, source: null, parameters: { power: 100 } };
    const epRestored = epHealing.heal(hpRestored.state, epRequest);
    assert.equal(epRestored.value.application.epGain.NEURAL, 100);
    state = epRestored.state;

    state = update(state, target, presence.appear([0, 0]));
    const hpAccepted = hpDamage.deal(state, hpLoss);
    assert.equal(hpAccepted.value.application.hpLoss, 30);
    const epAccepted = epDamage.deal(hpAccepted.state, epLoss);
    assert.equal(epAccepted.value.application.epLoss, 200);
});

test("HP adjustment shares directional reception, debt and loss protection without ordinary damage or healing", () => {
    const calls = [];
    const ordinary = () => assert.fail("adjustment must not enter ordinary damage or healing");
    const settle = addition => ({
        id: "settle", priority: 0,
        invoke(state, context, pending) {
            assert.equal(context.type, "ADJUSTMENT");
            assert.equal(pending.type, "NORMAL");
            return { state, value: { ...pending, amount: pending.amount + addition } };
        },
    });
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "source", hooks: Hooks.empty()
                .set(hpDecrease.settling, settle(8))
                .set(hpIncrease.settling, settle(-8)),
        }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", presence: {}, vitality: defineVitality(100),
            hooks: Hooks.empty()
                .set(hpDamage.beforeReceive, { id: "before", priority: 0, invoke: ordinary })
                .set(hpHealing.beforeReceive, { id: "before", priority: 0, invoke: ordinary })
                .set(hpDamage.targetApplied, { id: "applied", priority: 0, invoke: ordinary })
                .set(hpHealing.targetApplied, { id: "applied", priority: 0, invoke: ordinary })
                .set(hpDamage.completed, { id: "completed", priority: 0, invoke: ordinary })
                .set(hpHealing.completed, { id: "completed", priority: 0, invoke: ordinary })
                .set(hpDecrease.receiving, {
                    id: "receive", priority: 0,
                    invoke(current, context, pending) {
                        assert.equal(context.type, "ADJUSTMENT");
                        return { state: current, value: { ...pending, amount: pending.amount + 2 } };
                    },
                })
                .set(hpIncrease.receiving, {
                    id: "receive", priority: 0,
                    invoke(current, context, pending) {
                        assert.equal(context.type, "ADJUSTMENT");
                        return { state: current, value: pending.amount === 5
                            ? hpIncrease.cancel(pending, "UNSPECIFIED", context.forbidden)
                            : { ...pending, amount: pending.amount - 2 } };
                    },
                }),
        }, position: [1, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "killer", hooks: Hooks.empty().set(hpDecrease.targetKilled, {
                id: "kill", priority: 0,
                invoke(current, departure) {
                    calls.push(["kill", departure.killer.id, departure.unit.ref.id]);
                    return { state: current, value: undefined };
                },
            }),
        }, position: [2, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const killer = units.ref(get(state, 2));
    state = update(state, target, units.compose(
        presence.disappear(),
        vitality.setMaxMinusHpRatio(1),
        vitality.setRestriction({ id: "reject-damage", group: null, value: { allows: () => false } }),
    ));
    const adjust = (current, delta) => hpAdjustment.applyAdjustment(current, { source, target, killer, delta });

    const loss = adjust(state, -150);
    assert.equal(loss.value.type, "APPLIED");
    assert.equal(loss.value.received.amount, 160);
    assert.deepEqual(loss.value.application, {
        before: { hp: 100, minusHp: 0 }, after: { hp: 1, minusHp: 60 },
    });
    assert.equal(loss.value.killed, false);
    const cancelled = adjust(loss.state, 5);
    assert.equal(cancelled.value.type, "CANCELLED");
    assert.equal(cancelled.value.received.reason, "UNSPECIFIED");
    assert.deepEqual(get(cancelled.state, 1).vitality.health, { hp: 1, minusHp: 60 });
    const gain = adjust(cancelled.state, 90);
    assert.equal(gain.value.type, "APPLIED");
    assert.equal(gain.value.received.amount, 80);
    assert.deepEqual(gain.value.application, {
        before: { hp: 1, minusHp: 60 }, after: { hp: 21, minusHp: 0 },
    });
    assert.equal(gain.value.killed, false);
    assert.equal(adjust(gain.state, 0).value.type, "REJECTED");

    state = update(gain.state, target, units.setHook(vitality.lossCommitting, {
        id: "protect", priority: 0,
        invoke(current, context, health) {
            assert.equal(context.type, "ADJUSTMENT");
            calls.push(["protect", context.previous.hp]);
            assert.ok(health.hp <= 0 || health.minusHp >= 100);
            return { state: current, value: { hp: 1, minusHp: 0 } };
        },
    }));
    const protectedLoss = adjust(state, -200);
    assert.equal(protectedLoss.value.type, "APPLIED");
    assert.deepEqual(protectedLoss.value.application.after, { hp: 1, minusHp: 0 });
    assert.equal(protectedLoss.value.killed, false);
    assert.deepEqual(protectedLoss.state.events, state.events);
    state = update(protectedLoss.state, target, units.compose(
        units.removeHook(vitality.lossCommitting, "protect"),
        units.setHook(vitality.lossCommitted, {
            id: "observe-loss", priority: 0,
            invoke(current, { application }) {
                assert.equal(target.get(current).vitality.health.hp, application.after.hp);
                assert.equal(target.get(current).lifecycle, "ACTIVE");
                calls.push(["committed", application.after.hp]);
                return { state: current, value: undefined };
            },
        }),
    ));
    const lethal = adjust(state, -200);
    assert.equal(lethal.value.type, "APPLIED");
    assert.equal(lethal.value.killed, true);
    assert.equal(get(lethal.state, 1), undefined);
    assert.deepEqual(lethal.state.events.slice(state.events.length).map(({ type }) => type), ["UNIT_REMOVED"]);
    assert.deepEqual(calls, [["protect", 21], ["committed", 0], ["kill", 2, 1]]);
});
