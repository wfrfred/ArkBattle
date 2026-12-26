// Contract: [resource](../../../../../docs/architecture/resource.md).
import { attribute as defineAttribute, vitality as defineVitality, elemental as defineElemental } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import { update } from "../../../dist/core/unit/operations.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../../dist/core/battle/resource/hp/decrease.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as hpHealing from "../../../dist/core/battle/resource/hp/healing/index.js";
import * as epHealing from "../../../dist/core/battle/resource/ep/healing/index.js";
import * as vitality from "../../../dist/core/unit/capability/vitality/index.js";
import * as elemental from "../../../dist/core/unit/capability/elemental/index.js";
import * as offense from "../../../dist/core/unit/capability/offense/index.js";
import { spawn } from "../../helpers/unit.js";
import * as modifier from "../../../dist/core/common/modifier.js";
import { allyBursts } from "../../../dist/core/effects/elemental/index.js";
import { install } from "../../../dist/core/effect/index.js";
import { shelter } from "../../../dist/core/effects/protection/index.js";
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

function elementalDefinition(config = {}, hooks = Hooks.empty()) {
    return {
        id: "ep-receiver", hooks, presence: {}, side: { value: "ALLY" },
        elemental: { ...defineElemental(allyBursts), ...config },
    };
}

function injuryRequest(target, type, power, source = null) {
    return { target, source, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", parameters: { type, power } };
}

test("HP-01: calculation exposes each stage and Apply starts reception with the supplied fixed output", () => {
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: Hooks.empty() }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: {
            id: "target", hooks: Hooks.empty(),
            vitality: defineVitality(1000, { defense: defineAttribute(150), resistance: defineAttribute(80, 0, 100) }),
            elemental: {
                ...defineElemental(allyBursts),
                elementResistance: defineAttribute(95, 0, 100), damageResistance: defineAttribute(40, 0, 100),
            },
        }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    for (const [type, power, penetration, expected] of [
        ["PHYSICAL", 1000, { fixed: 100, proportional: 0.5 }, 975],
        ["PHYSICAL", 100, { fixed: 0, proportional: 0 }, 5],
        ["ARTS", 1000, { fixed: 10, proportional: 0.5 }, 650],
        ["TRUE", 1000, undefined, 1000],
        ["ELEMENTAL", 1000, undefined, 600],
    ]) {
        const request = damageRequest(source, target, power, type, penetration);
        assert.equal(hpDamage.formula(state, request, source).value.amount, expected);
    }

    const phases = [];
    state = update(
        state,
        source,
        units.compose(
            units.setHook(hpDamage.sourceFormula, {
                priority: 0,
                id: "stronger-output",
                invoke(current, _context, parameters) {
                    phases.push("source formula");
                    return {
                        state: current,
                        value: { ...parameters, attack: { ...parameters.attack, multiplier: 2, addition: 50 } },
                    };
                },
            }),
            units.setHook(hpDamage.sourceOutput, {
                priority: 0,
                id: "final-output",
                invoke(current, { basis }, amount) {
                    phases.push("output");
                    assert.deepEqual(basis, { type: "ARTS", power: 650 });
                    assert.equal(amount, 325);
                    return { state: current, value: amount * 0.8 };
                },
            }),
        ),
    );
    state = update(
        state,
        target,
        units.compose(
            units.setHook(hpDamage.targetFormula, {
                priority: 0,
                id: "arts-conversion",
                invoke(current, _context, parameters) {
                    phases.push("target formula");
                    return {
                        state: current,
                        value: {
                            type: "ARTS",
                            attack: { ...parameters.attack, power: parameters.attack.power + 50 },
                            penetration: { fixed: 30, proportional: 0 },
                        },
                    };
                },
            }),
            units.setHook(hpDamage.beforeReceive, {
                priority: 0,
                id: "try-cancelling-fixed-output",
                invoke(current, { basis, forbidden }, pending) {
                    phases.push("before receive");
                    assert.equal(basis, formulated.value.basis);
                    assert.equal(pending, fixed.value.initial);
                    assert.deepEqual(pending, { type: "FIXED", amount: 260 });
                    return { state: current, value: hpDecrease.cancel(pending, "MISS", forbidden) };
                },
            }),
            vitality.setRestriction({
                group: null,
                id: "arts-only",
                value: { allows: (_current, { request, basis }) =>
                    basis.type === "ARTS" && request.attackType === "ADDITION" && request.applyWay === "ALL" },
            }),
        ),
    );
    state = install(state, target, shelter(0.5), effectInitial).state;
    const request = { ...damageRequest(source, target, 250, "PHYSICAL"), attackType: "ADDITION", applyWay: "ALL" };
    const formulated = hpDamage.formula(state, request, source);
    assert.equal(formulated.request, request);
    assert.deepEqual(formulated.value, { basis: { type: "ARTS", power: 650 }, amount: 325 });
    assert.deepEqual(phases, ["source formula", "target formula"]);
    const prepared = hpDamage.output(formulated);
    assert.equal(prepared.request, request);
    assert.equal(prepared.value.basis, formulated.value.basis);
    assert.deepEqual(prepared.value.initial, { type: "NORMAL", amount: 260 });
    assert.equal(request.parameters.type, "PHYSICAL");
    assert.deepEqual(request.parameters.attack, { power: 250, multiplier: 1, addition: 0 });
    assert.equal(get(prepared.state, 1).vitality.health.hp, 1000);
    state = update(prepared.state, target, vitality.setContribution("resistance", {
        group: null,
        id: "later-resistance", value: [modifier.create({ finalAddition: 20 })],
    }));
    const normal = hpDamage.apply({ ...prepared, state }, {
        exclude: [[hpDamage.beforeReceive, null]], forbidden: new Set(),
    });
    assert.equal(normal.value.application.hpLoss, 130);

    const fixed = { state, request, value: { ...prepared.value, initial: hpDecrease.fix(prepared.value.initial) } };
    const cancelled = hpDamage.apply(fixed);
    assert.deepEqual(cancelled.value, {
        type: "CANCELLED", received: { type: "CANCELLED", amount: 260, reason: "MISS" },
    });
    assert.equal(get(cancelled.state, 1).vitality.health.hp, 1000);

    const applied = hpDamage.apply(fixed, { exclude: [], forbidden: new Set(["MISS"]) });
    assert.deepEqual(applied.value.received, { type: "FIXED", amount: 260 });
    assert.equal(applied.value.application.hpLoss, 260);
    assert.deepEqual(phases, ["source formula", "target formula", "output", "before receive", "before receive"]);
});

test("weak damage compares mitigated amounts before Output and keeps the requested type on ties", () => {
    const phases = [];
    const source = spawn(battle(), {
        id: "source", offense: { attack: defineAttribute(200) },
        hooks: Hooks.empty()
            .set(hpDamage.sourceFormula, {
                id: "weak", priority: 0,
                invoke(state, _, value) {
                    phases.push("formula");
                    return { state, value: { ...value, type: "WEAK" } };
                },
            })
            .set(hpDamage.sourceOutput, {
                id: "halve-arts", priority: 0,
                invoke(state, { basis }, amount) {
                    phases.push(basis.type);
                    return { state, value: basis.type === "ARTS" ? amount / 2 : amount };
                },
            }),
    }, [0, 0]);
    const target = spawn(source.state, {
        id: "target", hooks: Hooks.empty(),
        vitality: defineVitality(1000, { defense: defineAttribute(110), resistance: defineAttribute(60) }),
    }, [1, 0]);
    const state = update(target.state, source.ref, offense.setPenetrationContribution(
        "ARTS", "fixed", { id: "pierce", group: null, value: [modifier.create({ addition: 10 })] },
    ));
    const hit = (type, power) => hpDamage.deal(state, damageRequest(
        source.ref, target.ref, power, type, { fixed: 10, proportional: 0 },
    )).value.application.hpLoss;

    assert.equal(hit("PHYSICAL", 200), 60);
    assert.deepEqual(phases, ["formula", "ARTS"]);
    assert.equal(hit("ARTS", 300), 200);
    assert.equal(hit("ARTS", 250), 75);
    assert.equal(hit("PHYSICAL", 250), 150);
});

test("HP penetration merges per-hit additions into the current source's final-type attributes", () => {
    const sourceDefinition = { id: "source", hooks: Hooks.empty(), offense: { attack: defineAttribute(1000) } };
    const entry = (id, input) => ({ id, group: null, value: [modifier.create(input)] });
    const origin = spawn(battle(), sourceDefinition, [0, 0]);
    const source = origin.ref;
    const receiver = spawn(origin.state, {
        id: "target",
        vitality: defineVitality(10000, { defense: defineAttribute(150), resistance: defineAttribute(80, 0, 100) }),
        hooks: Hooks.empty().set(hpDamage.targetFormula, {
            id: "convert-and-update",
            priority: 0,
            invoke(current, { source }, parameters) {
                if (source?.get(current)?.lifecycle === "ACTIVE") {
                    current = units.update(current, source, offense.setPenetrationContribution(
                        "ARTS", "fixed", entry("fixed", { addition: 15, multiplier: 1, finalScaler: 1.5 }),
                    ));
                }
                return { state: current, value: parameters.type === "ARTS" ? parameters : { ...parameters, type: "ARTS", penetration: { fixed: 5, proportional: 0.2 } } };
            },
        }),
    }, [1, 0]);
    let state = units.update(receiver.state, source, units.compose(
        offense.setPenetrationContribution("PHYSICAL", "fixed", entry("physical", { addition: 150 })),
        offense.setPenetrationContribution("ARTS", "proportional", entry("proportional", { addition: 0.9, multiplier: 0.5 })),
        offense.setPenetrationRange("ARTS", "proportional", { min: null, max: 1.5 }),
    ));
    const request = damageRequest(source, receiver.ref, 1000, "PHYSICAL");
    const calculate = (current, input = request) => hpDamage.formula(current, input, input.source);
    // Fixed = (15 + 5) * 2 * 1.5 = 60; proportional = min(1.5, (0.9 + 0.2) * 1.5).
    // Effective RES = (80 - 60) * (1 - 1.5) = -10.
    const calculated = calculate(state);
    assert.deepEqual(calculated.value, {
        basis: { type: "ARTS", power: 1000 }, amount: 1100,
    });
    state = calculated.state;

    assert.equal(calculate(state, { ...request, source: null }).value.amount, 400);
    assert.equal(calculate(state, damageRequest(null, receiver.ref, 1000, "ARTS", { fixed: 0, proportional: 1.5 })).value.amount, 1000);

    state = units.update(state, source, units.setHook(units.removing, {
        id: "ending-source",
        priority: 0,
        invoke(current) {
            assert.equal(source.get(current).lifecycle, "ENDING");
            assert.equal(calculate(current).value.amount, 400);
            return { state: current, value: undefined };
        },
    }));
    state = units.remove(state, source, { reason: "RETREAT" });
    assert.equal(calculate(state).value.amount, 400);
});

test("HP formula source controls penetration independently of Hook exclusion and damage attribution", () => {
    const formulaSources = [];
    const kills = [];
    const attacker = spawn(battle(), {
        id: "attacker", offense: { attack: defineAttribute(1000) },
        hooks: Hooks.empty()
            .set(hpDamage.sourceFormula, { id: "excluded", priority: 0, invoke: () => assert.fail("source formula") })
            .set(hpDamage.sourceOutput, {
                id: "amplify", priority: 0,
                invoke(state, _context, amount) {
                    return { state, value: amount * 1.2 };
                },
            })
            .set(hpDecrease.targetKilled, {
                id: "credit", priority: 0,
                invoke(state, { killer }) {
                    kills.push(killer);
                    return { state, value: undefined };
                },
            }),
    }, [0, 0]);
    const receiver = spawn(attacker.state, {
        id: "receiver", vitality: defineVitality(480, { resistance: defineAttribute(50, 0, 100) }),
        hooks: Hooks.empty().set(hpDamage.targetFormula, {
            id: "increase", priority: 0,
            invoke(state, context, parameters) {
                formulaSources.push(context.source);
                return { state, value: { ...parameters, attack: { ...parameters.attack, addition: 50 } } };
            },
        }),
    }, [1, 0]);
    const state = update(receiver.state, attacker.ref, offense.setPenetrationContribution("ARTS", "proportional", {
        id: "half", group: null, value: [modifier.create({ addition: 0.5 })],
    }));
    const request = damageRequest(attacker.ref, receiver.ref, 750, "ARTS");
    const excluded = hpDamage.formula(state, request, attacker.ref, {
        exclude: [[hpDamage.sourceFormula, null]],
    });
    assert.equal(excluded.value.amount, 600);

    const sourceless = hpDamage.formula(state, request, null);
    assert.deepEqual(formulaSources, [attacker.ref, null]);
    assert.equal(sourceless.value.amount, 400);
    const applied = hpDamage.apply(hpDamage.output(sourceless));
    assert.equal(applied.value.received.amount, 480);
    assert.deepEqual(kills, [attacker.ref]);
});

test("HP stages accept caller-provided values without replaying earlier Hooks", () => {
    const source = spawn(battle(), {
        id: "source", hooks: Hooks.empty()
            .set(hpDamage.sourceFormula, { id: "unused", priority: 0, invoke: () => assert.fail("formula") })
            .set(hpDamage.sourceOutput, {
                id: "positive", priority: 0,
                invoke(state, _context, amount) {
                    return { state, value: amount + 7 };
                },
            }),
    }, [0, 0]);
    const target = spawn(source.state, {
        id: "target", vitality: defineVitality(100),
        hooks: Hooks.empty(),
    }, [1, 0]);
    const request = damageRequest(source.ref, target.ref, 50);
    const basis = { type: "TRUE", power: 50 };
    const prepared = hpDamage.output({ state: target.state, request, value: { basis, amount: 0 } });
    const first = hpDamage.apply(prepared);
    assert.equal(first.value.application.hpLoss, 7);
    const second = hpDamage.apply({
        state: first.state, request, value: { basis, initial: { type: "NORMAL", amount: 30 } },
    });
    assert.equal(target.ref.get(second.state).vitality.health.hp, 63);
});

test("HP stage failures keep nested changes and the original request until Apply completes", () => {
    for (const key of [hpDamage.sourceFormula, hpDamage.sourceOutput]) {
        const completions = [];
        const source = spawn(battle(), {
            id: "source", hooks: Hooks.empty()
                .set(key, {
                    id: "remove-target", priority: 1,
                    invoke(state, { request }, value) {
                        return { state: units.remove(state, request.target, { reason: "SCRIPT" }), value };
                    },
                })
                .set(hpDamage.sourceOutput, { id: "too-late", priority: 0, invoke: () => assert.fail("late output") })
                .set(hpDamage.completed, {
                    id: "observe", priority: 0,
                    invoke(state, context) {
                        completions.push(context);
                        return { state, value: undefined };
                    },
                }),
        }, [0, 0]);
        const target = spawn(source.state, { id: "target", hooks: Hooks.empty(), vitality: defineVitality(100) }, [1, 0]);
        const request = damageRequest(source.ref, target.ref, 50);
        const prepared = hpDamage.output(hpDamage.formula(target.state, request, source.ref));
        assert.equal(prepared.value, undefined);
        assert.equal(prepared.request, request);
        assert.equal(target.ref.get(prepared.state), undefined);
        assert.equal(completions.length, 0);
        const result = hpDamage.apply(prepared);
        assert.equal(result.value.type, "REJECTED");
        assert.deepEqual(completions, [{ request, outcome: result.value }]);
    }
});

test("HP-02: independent outputs retain their own business state and only the supplied result is applied", () => {
    const sourceHooks = Hooks.empty()
        .set(hpDamage.sourceFormula, {
            priority: 0,
            id: "recover-on-output",
            invoke(state, { source }, parameters) {
                const recovery = healingRequest(source, source, parameters.type === "ARTS" ? 20 : 10);
                return { state: hpHealing.heal(state, recovery).state, value: parameters };
            },
        })
        .set(hpDamage.sourceOutput, {
            priority: 0,
            id: "arts-output",
            invoke: (state, { basis }, amount) => ({ state, value: basis.type === "ARTS" ? amount * 2 : amount }),
        });
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks: sourceHooks, vitality: defineVitality(200) }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "target", hooks: Hooks.empty(), vitality: defineVitality(500, { resistance: defineAttribute(10, 0, 100) }) }, position: [1, 0] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const preparation = damageRequest(null, source, 100);
    state = hpDamage.deal(state, preparation).state;
    let receptions = 0;
    state = update(state, target, units.setHook(hpDecrease.receiving, {
        priority: 0,
        id: "count-receptions",
        invoke(current, _context, pending) { receptions++; return { state: current, value: pending }; },
    }));

    const physicalRequest = damageRequest(source, target, 100, "PHYSICAL");
    const artsRequest = damageRequest(source, target, 100, "ARTS");
    const physical = hpDamage.output(hpDamage.formula(state, physicalRequest, source));
    const arts = hpDamage.output(hpDamage.formula(state, artsRequest, source));
    assert.equal(get(state, 0).vitality.health.hp, 100);
    assert.equal(get(physical.state, 0).vitality.health.hp, 110);
    assert.equal(get(arts.state, 0).vitality.health.hp, 120);
    assert.equal(receptions, 0);
    assert.ok(arts.value.initial.amount > physical.value.initial.amount);
    const result = hpDamage.apply(arts);
    assert.equal(result.value.application.hpLoss, 180);
    assert.equal(get(result.state, 0).vitality.health.hp, 120);
    assert.equal(get(result.state, 1).vitality.health.hp, 320);
    assert.equal(receptions, 1);
    assert.equal(get(physical.state, 1).vitality.health.hp, 500);
});

test("EP-01: full resistance preserves formula floors and sampled EP output; HP elemental resistance is independent", () => {
    const sourceHooks = Hooks.empty().set(epDamage.sourceFormula, {
        priority: 0,
        id: "converted-output",
        invoke: (state, _context, current) => ({
            state,
            value: { ...current, type: "NEURAL", power: 200 },
        }),
    }).set(epDamage.sourceOutput, {
        priority: 0,
        id: "output-scale",
        invoke(state, { basis }, amount) {
            assert.deepEqual(basis, { type: "NEURAL", power: 200 });
            return { state, value: amount / 2 };
        },
    });
    let state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: {
            ...elementalDefinition({ elementResistance: defineAttribute(100, 0, 100), damageResistance: defineAttribute(100, 0, 100) }),
            vitality: defineVitality(1000, { defense: defineAttribute(1000), resistance: defineAttribute(99, 0, 100) }),
        }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "resource-free-source", hooks: sourceHooks }, position: [1, 0] },
    ]);
    const target = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const incoming = injuryRequest(target, "BURN", 100, source);
    const formulated = epDamage.formula(state, incoming, source);
    assert.deepEqual(formulated.value, { basis: { type: "NEURAL", power: 200 }, amount: 10 });
    const prepared = epDamage.output(formulated);
    assert.deepEqual(prepared.value.initial, { type: "NORMAL", amount: 5 });
    assert.equal(incoming.parameters.type, "BURN");
    assert.deepEqual(get(prepared.state, 0).elemental.ep, elemental.elementValues(1000));
    state = update(prepared.state, target, units.compose(elemental.setContribution("elementResistance", {
            group: null,
            id: "changed-after-calculation", value: [modifier.create({ finalAddition: -50 })],
        }), elemental.setRestriction("damageRestrictions", {
            group: null,
            id: "only-neural", value: { allows: (_current, { type }) => type === "NEURAL" },
        })));
    const preceding = injuryRequest(target, "NEURAL", 50);
    state = epDamage.deal(state, preceding).state;
    const applied = epDamage.apply({ ...prepared, state });
    assert.deepEqual(applied.value.application, {
        type: "NEURAL", epBefore: 975, epAfter: 970, epLoss: 5, burst: null,
    });
    assert.equal(get(applied.state, 0).elemental.ep.BURN, 1000);
    const hpRequest = {
        source: null,
        target,
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", attackHit: null, hitRecovery: true, killer: null, parameters: { type: "ELEMENTAL", attack: { power: 100, multiplier: 1, addition: 0 } },
    };
    const hp = hpDamage.deal(applied.state, hpRequest);
    assert.equal(hp.value.application.hpLoss, 5);
    assert.equal(get(hp.state, 0).elemental.ep.NEURAL, 970);
});

test("APPLY-02: a formula can change negative input and final output clamps before reception", () => {
    const hooks = Hooks.empty()
        .set(epHealing.sourceFormula, {
            priority: 0,
            id: "formula",
            invoke(state, _context, current) {
                assert.equal(current.power, -10);
                return { state, value: { ...current, power: 10 } };
            },
        }).set(epHealing.sourceOutput, {
            priority: 0,
            id: "output",
            invoke(state, _context, amount) {
                assert.equal(amount, 10);
                return { state, value: -5 };
            },
        });
    const receiver = elementalDefinition({}, Hooks.empty().set(epHealing.beforeReceive, {
        priority: 0,
        id: "receive",
        invoke: () => assert.fail("zero output cannot start receiving"),
    }));
    const state = battle([
        { hooks: Hooks.empty(), initial: {}, definition: { id: "source", hooks }, position: [0, 0] },
        { hooks: Hooks.empty(), initial: {}, definition: receiver, position: [1, 0] },
    ]);
    const request = {
        source: units.ref(get(state, 0)),
        target: units.ref(get(state, 1)),
        parameters: { power: -10 },
    };
    const formulated = epHealing.formula(state, request, request.source);
    assert.equal(formulated.value.amount, 10);
    const prepared = epHealing.output(formulated);
    assert.deepEqual(prepared.value.initial, { amount: 0 });
    assert.equal(epHealing.apply(prepared).value.type, "REJECTED");
});
