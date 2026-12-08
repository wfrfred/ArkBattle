// Contract: [action](../../../docs/architecture/action.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, vitality } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { target } from "../../helpers/scenario.js";
import { Hooks } from "../../../dist/core/hook.js";
import { normal as normalSite } from "../../../dist/content/terrain/condition.js";
import { effectInitial } from "../../helpers/effect.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { step, isContentEvent } from "../../../dist/core/battle/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as units from "../../../dist/core/unit/index.js";
import { disarm } from "../../../dist/core/effects/abnormal/index.js";
import { install } from "../../../dist/core/effect/index.js";
import { create } from "../../../dist/content/common/actions/replacement.js";
import { attackStarted } from "../../../dist/content/common/actions/event.js";

function fixture({ initial = 4, ordinary = true, special = true, prepareEnhanced = null } = {}) {
    const preparations = [];
    let normalTarget, enhancedTarget;
    function behavior(role, targetRef, power) {
        return {
            prepare(state, host, action) {
                preparations.push([role, host.get(state).skill.activation !== null]);
                const target = targetRef();
                if (target?.get(state) === undefined) return { state, value: null };
                const value = {
                    targets: [target],
                    timing: { type: "FIXED", durationTicks: (action.state.windupTicks ?? 1) + 1, triggers: [{ type: "RELEASE", offsetTicks: action.state.windupTicks ?? 1 }] },
                    data: {},
                };
                return { state: role === "enhanced" && prepareEnhanced !== null
                    ? prepareEnhanced(state, host, action) : state, value };
            },
            output(state, source, self) {
                return damage(state, { source, target: self.state.round.targets[0],
                    applyWay: "MELEE", parameters: parameters(power, "TRUE") }).state;
            },
        };
    }
    const { action, skill } = create({
        id: "attack", normalAttack: true, period: { type: "ATTACK_SPEED" }, applyWay: "MELEE",
        initialize: state => ({ state, value: {} }),
        skill: { id: "strong", cost: 2, sp: {
            initial, capacity: 4, recovery: { type: "ACTION", amount: 1 },
            recoverySpeed: attribute(1), recoveryMultiplier: attribute(1),
        } },
        normal: behavior("normal", () => normalTarget, 7),
        enhanced: { ...behavior("enhanced", () => enhancedTarget, 14), hasTarget: state => enhancedTarget?.get(state) !== undefined },
    });
    const source = spawn(battle([], { rows: 1, columns: 32, siteCondition: normalSite, rngState: 0 }), {
        id: "source", hooks: Hooks.empty(), vitality: vitality(100), side: { value: "ALLY" }, presence: {},
        offense: { attack: attribute(10) }, layer: { type: "GROUND" },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        action: { speed: attribute(100), interval: attribute(2), engagementAttack: null, definitions: [action] },
        skill: { definition: skill },
    }, [0, 0]);
    let state = source.state;
    const overrides = { vitality: vitality(100), targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] } };
    if (ordinary) {
        const spawned = target(state, [1, 0], overrides);
        state = spawned.state;
        normalTarget = spawned.ref;
    }
    if (special) {
        const spawned = target(state, [2, 0], overrides);
        state = spawned.state;
        enhancedTarget = spawned.ref;
    }
    return { host: source.ref, preparations, state, normalTarget, enhancedTarget };
}
function current(state, host) {
    return host.get(state).action.actions.get("attack");
}
function withStartedHook(state, host, invoke) {
    return units.update(state, host, units.setHook(skills.activationStarted, {
        id: "test/activation-started", priority: 0, invoke,
    }));
}
function activationEvents(state) {
    return state.events.filter(event => ["SKILL_ACTIVATED", "SKILL_ENDED"].includes(event.type))
        .map(event => event.type);
}
function startTarget(state) {
    return state.events.find(event => isContentEvent(event, attackStarted))?.payload.targetUnitId;
}

test("replacement composition declares CONTENT scheduling", () => {
    const { host, state } = fixture();
    assert.equal(host.get(state).skill.definition.activation.trigger, "CONTENT");
});

test("replacement tests its own target policy, not ordinary range, before paying", () => {
    for (const [ordinary, special] of [[true, false], [false, true], [false, false], [true, true]]) {
        const { host, preparations, normalTarget, enhancedTarget, state: initial } = fixture({ ordinary, special });
        assert.equal(skills.canActivate(initial, skills.ref(host.get(initial).skill), null), special);
        assert.deepEqual(preparations, [], "eligibility is a pure query, not actual selection");
        const state = step(initial, []);
        assert.deepEqual(preparations, [[special ? "enhanced" : "normal", special]]);
        const focused = host.get(state);
        assert.equal(focused.skill.sp.value, special ? 2 : 4);
        assert.equal(focused.skill.activation !== null, special);
        assert.equal(startTarget(state), special ? enhancedTarget.id : normalTarget?.id);
        assert.equal(current(state, host).execution !== null, ordinary || special);
        if (special) {
            assert.ok(state.events.findIndex(event => event.type === "SKILL_ACTIVATED") <
                state.events.findIndex(event => isContentEvent(event, attackStarted)));
        }
    }
});

test("actual attack opportunity consumes newly full SP when the preceding execution ends on the same tick", () => {
    const { host, normalTarget, enhancedTarget, state: initial } = fixture({ initial: 1 });
    let state = step(initial, []);
    assert.equal(startTarget(state), normalTarget.id);
    const ordinary = current(state, host).execution.ref;
    assert.equal(host.get(state).skill.sp.value, 1);
    state = step(state, []);
    assert.equal(host.get(state).skill.sp.value, 2);
    assert.equal(normalTarget.get(state).vitality.health.hp, 93);
    assert.equal(ordinary.get(state).lifecycle, "ACTIVE");
    assert.equal(actions.canStart(state, actions.ref(current(state, host))), false);
    state = step(state, []);
    assert.equal(ordinary.get(state), undefined);
    assert.equal(startTarget(state), enhancedTarget.id);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(current(state, host).execution.startedAtTick, 2);
    assert.equal(current(state, host).cooldown.readyAtTick, 4);
    state = step(state, []);
    assert.equal(enhancedTarget.get(state).vitality.health.hp, 86);
    assert.equal(host.get(state).skill.sp.value, 0, "strong release is blocked from ACTION recovery");
    state = step(state, []);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(startTarget(state), normalTarget.id);
});

test("full charges cannot bypass attack cooldown, occupancy or disarm; a skill restriction permits ordinary attack", () => {
    const { host, normalTarget, enhancedTarget, state: initial } = fixture();
    const denied = install(initial, host, disarm, effectInitial).state;
    let state = step(denied, []);
    assert.equal(host.get(state).skill.sp.value, 4);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(current(state, host).execution, null);
    const blockedSkill = units.update(initial, host, skills.setRestriction("activationRestrictions", {
        id: "test/no-skill", group: null, value: { allows: () => false },
    }));
    state = step(blockedSkill, []);
    assert.equal(startTarget(state), normalTarget.id);
    assert.equal(host.get(state).skill.sp.value, 4);
    state = step(initial, []);
    assert.equal(startTarget(state), enhancedTarget.id);
    assert.equal(host.get(state).skill.sp.value, 2);
    const reference = current(state, host).execution.ref;
    state = step(state, []);
    assert.equal(startTarget(state), undefined);
    assert.equal(current(state, host).execution.ref, reference);
    assert.equal(host.get(state).skill.sp.value, 2);
    state = step(state, []);
    assert.equal(startTarget(state), enhancedTarget.id);
    assert.equal(current(state, host).execution.startedAtTick, 2);
    assert.equal(host.get(state).skill.sp.value, 0);
});

test("synchronous activation or preparation interference closes the paid round before start rejects", () => {
    const scenarios = ["activation/disarm", "activation/target", "prepare/disarm"];
    for (const scenario of scenarios) {
        const { host, preparations, enhancedTarget, state: initial } = fixture({
            prepareEnhanced: scenario === "prepare/disarm"
                ? (state, source) => install(state, source, disarm, effectInitial).state : null,
        });
        let state = initial;
        if (scenario.startsWith("activation/")) {
            state = withStartedHook(state, host, (state, { host }) => ({
                state: scenario === "activation/disarm"
                    ? install(state, host, disarm, effectInitial).state
                    : units.remove(state, enhancedTarget, { reason: "DEATH", killer: null }),
                value: undefined,
            }));
        }
        state = step(state, []);
        assert.deepEqual(activationEvents(state), ["SKILL_ACTIVATED", "SKILL_ENDED"], scenario);
        assert.deepEqual(preparations, scenario === "activation/disarm" ? [] : [["enhanced", true]], scenario);
        assert.equal(host.get(state).skill.sp.value, 2, scenario);
        assert.equal(host.get(state).skill.activation, null, scenario);
        assert.equal(current(state, host).execution, null, scenario);
        assert.equal(current(state, host).cooldown.readyAtTick, 0, scenario);
        assert.equal(startTarget(state), undefined, scenario);
        state = skills.recover(state, host, "EXTERNAL", 1).state;
        assert.equal(host.get(state).skill.sp.value, 3, scenario);
    }
});

test("an activation notification ending the paid round cannot bind or close a later activation", () => {
    const { host, state: initial } = fixture();
    let replacement;
    let state = withStartedHook(initial, host, (state, { host, event }) => {
        state = units.update(state, host, units.removeHook(skills.activationStarted, "test/activation-started"));
        state = skills.finish(state, event.ref);
        const next = skills.activate(state, skills.ref(host.get(state).skill), null);
        replacement = next.value;
        return { state: next.state, value: undefined };
    });
    state = step(state, []);
    assert.ok(replacement);
    assert.equal(current(state, host).execution, null);
    assert.equal(host.get(state).skill.activation.ref, replacement);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.deepEqual(activationEvents(state), ["SKILL_ACTIVATED", "SKILL_ENDED", "SKILL_ACTIVATED"]);
});


test("enhanced preparation reads the persistent attack state after activation notifications", () => {
    const { host, enhancedTarget, state: initial } = fixture();
    let state = withStartedHook(initial, host, (state, { host }) => ({
        state: actions.setState(state, actions.ref(current(state, host)), { windupTicks: 3 }),
        value: undefined,
    }));
    state = step(state, []);
    assert.equal(startTarget(state), enhancedTarget.id);
    state = step(step(state, []), []);
    assert.equal(enhancedTarget.get(state).vitality.health.hp, 100);
    state = step(state, []);
    assert.equal(enhancedTarget.get(state).vitality.health.hp, 86);
});


test("interrupting a replacement leaves the single attack clock in cooldown even with another charge", () => {
    const { host, enhancedTarget, state: initial } = fixture();
    let state = step(initial, []);
    const execution = current(state, host).execution.ref;
    state = actions.cancel(state, execution, "INTERRUPTED");
    assert.equal(current(state, host).execution, null);
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(current(state, host).cooldown.readyAtTick, 2);
    state = step(state, []);
    assert.equal(current(state, host).execution, null);
    assert.equal(host.get(state).skill.sp.value, 2);
    state = step(state, []);
    assert.equal(startTarget(state), enhancedTarget.id);
    assert.equal(host.get(state).skill.sp.value, 0);
});
