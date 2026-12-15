// Contract: [Effect](../../../../../docs/architecture/effect.md#标准属性效果).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { definition as skillDefinition } from "../../helpers/skill.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import {
    encourageAttack, encourageDefense, encourageMaxHp, encourageImmunity, isEncourageImmune,
    massLoss, peakPerformanceAttack, peakPerformanceAttackSpeed, spRecover, weaken,
    stealAttackTarget, stealDefenseTarget, stealMaxHpTarget, stealAttackSpeedTarget,
} from "../../../dist/core/effects/attribute.js";
import { berserk, spRecovery } from "../../../dist/core/effects/berserk.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as offense from "../../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed, setSpeedContribution } from "../../../dist/core/unit/capability/action/index.js";
import { resolveRecoverySpeed } from "../../../dist/core/unit/capability/skill/index.js";
import { shiftable } from "../../../dist/core/unit/capability/shifting/index.js";
import * as health from "../../../dist/core/unit/capability/vitality/index.js";
import { update } from "../../../dist/core/unit/index.js";

test("weaken competes across sources by strength while multiplying ordinary attack reduction independently", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    const state = update(second.state, host.ref, offense.setAttackContribution({
        id: "ordinary-attack-reduction", group: null, value: [modifier({ multiplier: -0.2 })],
    }));
    const mild = effects.install(state, host.ref, weaken(0.25), { ...effectInitial, source: first.ref });
    const strong = effects.install(mild.state, host.ref, weaken(0.5), { ...effectInitial, source: second.ref });
    assert.equal(offense.resolveAttack(strong.state, host.ref.get(strong.state)), 40);
});

test("encourage competes independently by ratio and adds the winner's sampled amount", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
        vitality: vitality(1000, { defense: attribute(200) }),
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    const ordinary = { id: "ordinary", group: null, value: [modifier({ multiplier: 0.5 })] };
    let state = update(second.state, host.ref, offense.setAttackContribution(ordinary));
    state = update(state, host.ref, health.setContribution("defense", ordinary));
    state = update(state, host.ref, health.setMaxHpContribution(ordinary));
    const initial = { ...effectInitial, source: first.ref };
    state = effects.install(state, host.ref, encourageAttack({ ratio: 1, sampledAmount: 399 }), initial).state;
    state = effects.install(state, host.ref, encourageDefense({ ratio: 0.6001, sampledAmount: 80 }), initial).state;
    state = effects.install(state, host.ref, encourageMaxHp({ ratio: 0.5, sampledAmount: 300 }), initial).state;

    const other = { ...effectInitial, source: second.ref };
    state = effects.install(state, host.ref, encourageAttack({ ratio: 1.1, sampledAmount: 355.63 }), other).state;
    state = effects.install(state, host.ref, encourageDefense({ ratio: 0.6009, sampledAmount: 110 }), other).state;
    state = effects.install(state, host.ref, encourageMaxHp({ ratio: 0.8, sampledAmount: 250 }), other).state;
    const unit = host.ref.get(state);
    assert.deepEqual([
        offense.resolveAttack(state, unit),
        health.resolveDefense(state, unit),
        health.resolveMaxHp(unit.definition.vitality, unit.vitality),
    ], [505.63, 380, 1750]);
});

test("target attribute theft independently subtracts the strongest sampled final amount across sources", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
        vitality: vitality(1000, { defense: attribute(200) }),
        action: actionCapability(),
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    const ordinary = { id: "ordinary", group: null, value: [modifier({ multiplier: 0.5 })] };
    let state = update(second.state, host.ref, offense.setAttackContribution(ordinary));
    state = update(state, host.ref, health.setContribution("defense", ordinary));
    state = update(state, host.ref, health.setMaxHpContribution(ordinary));
    state = update(state, host.ref, setSpeedContribution(ordinary));
    const one = { ...effectInitial, source: first.ref };
    const two = { ...effectInitial, source: second.ref };
    state = effects.install(state, host.ref, stealAttackTarget(20), one).state;
    state = effects.install(state, host.ref, stealDefenseTarget(60), one).state;
    state = effects.install(state, host.ref, stealMaxHpTarget(100), one).state;
    state = effects.install(state, host.ref, stealAttackSpeedTarget(15), one).state;
    state = effects.install(state, host.ref, stealAttackTarget(40), two).state;
    state = effects.install(state, host.ref, stealDefenseTarget(30), two).state;
    state = effects.install(state, host.ref, stealMaxHpTarget(200), two).state;
    state = effects.install(state, host.ref, stealAttackSpeedTarget(10), two).state;
    const unit = host.ref.get(state);
    assert.deepEqual([
        offense.resolveAttack(state, unit),
        health.resolveDefense(state, unit),
        health.resolveMaxHp(unit.definition.vitality, unit.vitality),
        resolveSpeed(unit),
    ], [110, 240, 1300, 135]);
});

test("encourage immunity is an effective selection marker, not an effect admission rule", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
    }, [1, 1]);
    const marker = effects.install(host.state, host.ref, encourageImmunity, effectInitial);
    assert.equal(isEncourageImmune(marker.state, host.ref), true);
    const direct = effects.install(marker.state, host.ref, encourageAttack({ ratio: 0.5, sampledAmount: 50 }), effectInitial);
    assert.equal(offense.resolveAttack(direct.state, host.ref.get(direct.state)), 150);
    const disabled = effects.setEnabled(direct.state, marker.value, false);
    assert.equal(isEncourageImmune(disabled, host.ref), false);
});

test("mass loss shares one weight reduction across sources without merging ordinary weight modifiers", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(),
        locomotion: {
            halfBodyWidth: 0.1, speed: attribute(1),
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(4), restrictions: [],
            body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 1 },
        },
    }, [1, 1], { locomotion: { mode: "WALK" } });
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    let state = update(second.state, host.ref, shiftable.setMassLevelContribution({
        id: "ordinary", group: null, value: [modifier({ addition: -1 })],
    }));
    const mass = () => shiftable.resolveMassLevel(state, host.ref.get(state));
    assert.equal(mass(), 3);
    const one = effects.install(state, host.ref, massLoss, { ...effectInitial, source: first.ref });
    const two = effects.install(one.state, host.ref, massLoss, { ...effectInitial, source: second.ref });
    state = two.state;
    assert.equal(mass(), 2);
});

test("peak performance has independently competing attack multiplier and attack speed addition", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
        action: actionCapability(),
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    let state = update(second.state, host.ref, offense.setAttackContribution({
        id: "ordinary", group: null, value: [modifier({ multiplier: 0.5 })],
    }));
    const initial = { ...effectInitial, source: first.ref };
    state = effects.install(state, host.ref, peakPerformanceAttack(0.5), initial).state;
    state = effects.install(state, host.ref, peakPerformanceAttackSpeed(10), initial).state;
    const other = { ...effectInitial, source: second.ref };
    state = effects.install(state, host.ref, peakPerformanceAttack(0.25), other).state;
    state = effects.install(state, host.ref, peakPerformanceAttackSpeed(30), other).state;
    const unit = host.ref.get(state);
    assert.deepEqual([offense.resolveAttack(state, unit), resolveSpeed(unit)], [200, 130]);
});

test("spRecover shares the strongest speed addition independently of SP recovery berserk", () => {
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), vitality: vitality(100),
        skill: { definition: skillDefinition() },
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    const injured = damage(second.state, {
        attackHit: null, source: null, target: host.ref, parameters: parameters(50, "TRUE"),
    }).state;
    let state = effects.install(injured, host.ref, berserk(spRecovery, {
        maxBonus: 1, minHpRatio: 0.5, sample: "HOST",
    }), effectInitial).state;
    state = effects.install(state, host.ref, spRecover(0.5), { ...effectInitial, source: first.ref }).state;
    state = effects.install(state, host.ref, spRecover(1), { ...effectInitial, source: second.ref }).state;
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 3);
});
