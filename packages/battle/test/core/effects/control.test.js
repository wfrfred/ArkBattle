// Contract: [effect](../../../../../docs/architecture/effect.md#10-标准效果库与候选范围), [started](../../../../../docs/architecture/effect.md#同宿主开始通知).
import { attribute as defineAttribute, vitality as defineVitality } from "../../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import * as sp from "../../../dist/core/unit/capability/skill/sp.js";
import * as effects from "../../../dist/core/effect/index.js";
import { advance as advanceLocomotion, setTarget, setSpeedContribution, removeSpeedContribution } from "../../../dist/core/unit/capability/locomotion/index.js";
import * as facing from "../../../dist/core/unit/capability/facing/index.js";
import { resolveResistance } from "../../../dist/core/unit/capability/vitality/index.js";
import { resolve as resolveAttribute } from "../../../dist/core/unit/attribute.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { stun, stunRestriction, silence, silenceRestriction, silenceImmunity, silenceAnti, silenceable, suppressWhile, isSilenced, blockSkillActivation, blockSpRecovery, bind, slowDown, isSlowedDown, resistance, sluggish, sluggishImmunity, coldForEnemy, coldForAlly, frozenHolder, frozenForEnemy, frozenForAlly, applyColdForEnemy, applyColdForAlly, disarm, tremble, trembleImmunity, trembleAnti, silenceableAction, coldImmunity, frozenImmunity, isStunned, isCold, isFrozen, isDisarmed, isTrembling, doze, dozeImmunity, isDozing } from "../../../dist/core/effects/abnormal/index.js";
import { invincible, isInvincible } from "../../../dist/core/effects/protection/index.js";
import { effectInitial } from "../../helpers/effect.js";

function actor(ignoreRestrictions, onEnd = state => state) {
    const action = {
        id: "held", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
        onEnd,
    };
    const skill = {
        id: "control-skill", initialize: state => ({ state, value: {} }),
        sp: { initial: 10, cost: defineAttribute(10, 1), maxCharges: 1, recovery: { type: "TIME" }, recoverySpeed: defineAttribute(1), recoveryMultiplier: defineAttribute(1) },
        activation: { trigger: "MANUAL", startup: null, ignoreRestrictions, initialize: () => ({ state: {}, duration: { type: "INFINITE" } }) },
    };
    const definition = {
        id: "controlled", hooks: Hooks.empty(),
        action: { speed: defineAttribute(100, 20), interval: defineAttribute(10), engagementAttack: null, definitions: [action] },
        skill: { definition: skill },
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 2 }, restrictions: [] },
        facing: { restrictions: [] },
        locomotion: { halfBodyWidth: 0, speed: defineAttribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    };
    return { definition, action, skill };
}

function canMove(state, reference) {
    const self = reference.get(state);
    const goal = [self.position[0] + 0.05, self.position[1]];
    const moved = advanceLocomotion(units.update(state, reference, setTarget({ nextPoint: goal, goal })), reference);
    return reference.get(moved).position[0] > self.position[0];
}

function timed(ticks) {
    return { ...effectInitial, expiration: effects.duration(ticks) };
}

function advance(state, tick) {
    while (state.tick < tick) state = effects.advance({ ...state, tick: state.tick + 1 });
    return state;
}

function active(state, host, definition) {
    return effects.forHost(state, host).filter(effect => effect.definition === definition && effect.lifecycle === "ACTIVE").toArray();
}

function controlFixture(content, side = "ENEMY") {
    const definition = {
        ...content.definition,
        side: { value: side },
        vitality: defineVitality(100, { resistance: defineAttribute(50, 0, 100) }),
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: defineAttribute(0), restrictions: [] },
    };
    const host = spawn(battle(), definition, [1, 1], {
        locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" },
    });
    const target = spawn(host.state, {
        id: "blockable", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] },
    }, [1.5, 1]);
    return { state: target.state, host: host.ref, target: target.ref };
}

function controlBattle(content, side) {
    return controlFixture(content, side).state;
}

function moveSpeed(state, reference) {
    const self = reference.get(state);
    return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, state, self);
}

function withActions(content, definitions) {
    return {
        ...content,
        definition: { ...content.definition, action: { ...content.definition.action, definitions } },
    };
}

function actionRef(state, host, definition) {
    return actions.ref(host.get(state).action.actions.get(definition));
}

function startedListener(hook) {
    return {
        id: "test/started-listener", group: null, initialize: () => ({}),
        onInstall(state, self) {
            return effects.setStartedHook(state, self.ref, { ...hook, id: `@effect/${self.id}/${hook.id}` });
        },
    };
}

test("a resistable effect starts once between installation and immediate expiration", () => {
    const { state, host } = controlFixture(actor([]));
    const events = [];
    const listener = startedListener({
        id: "resistable", priority: 0,
        accepts: (state, incoming) => incoming.get(state).resistable,
        invoke(state) {
            events.push("started");
            return { state, value: undefined };
        },
    });
    const watching = effects.install(state, host, listener, effectInitial);
    const ignored = effects.install(watching.state, host, bind, effectInitial);
    effects.install(ignored.state, host, {
        id: "test/instant", group: null, initialize: () => ({}),
        onInstall(state) { events.push("install"); return state; },
        onEnd(state) { events.push("end"); return state; },
    }, { ...timed(0), resistable: true });
    assert.deepEqual(events, ["install", "started", "end"]);
});

test("a same-source sluggish starts while suppressed and does not start again when immunity ends", () => {
    const { state, host, target: source } = controlFixture(actor([]));
    const seen = [];
    const listener = startedListener({
        id: "sluggish", priority: 0,
        accepts(state, incoming) {
            const effect = incoming.get(state);
            return effect.definition.id === sluggish.id && effect.source === source;
        },
        invoke(state, incoming) {
            seen.push(incoming);
            return { state, value: undefined };
        },
    });
    const watching = effects.install(state, host, listener, { ...effectInitial, source });
    const immune = effects.install(watching.state, host, sluggishImmunity, { ...effectInitial, source });
    const slow = effects.install(immune.state, host, sluggish, { ...timed(4), source });
    const other = effects.install(slow.state, host, sluggish, { ...timed(4), source: host });
    assert.equal(slow.value.get(other.state).lifecycle, "INACTIVE");
    assert.equal(seen.length, 1);
    const enabled = effects.remove(other.state, immune.value);
    assert.equal(slow.value.get(enabled).lifecycle, "ACTIVE");
    assert.deepEqual(seen, [slow.value]);
});

test("removing an incoming composite stun preserves installation costs, the running action and blocking", () => {
    const content = actor([], () => assert.fail("action interrupted"));
    const { state, host, target } = controlFixture(content);
    const prior = effects.install(state, host, stun, { ...effectInitial, enabled: false });
    let intercepted;
    const listener = startedListener({
        id: "intercept", priority: 0,
        accepts: (state, incoming) => effects.containsDefinition(incoming.get(state).definition, stun.id),
        invoke(state, incoming) {
            intercepted = incoming;
            return { state: effects.remove(state, incoming), value: undefined };
        },
    });
    const watching = effects.install(prior.state, host, listener, effectInitial);
    const blockingState = blocking.search(watching.state, host);
    const running = actions.start(blockingState, actionRef(blockingState, host, content.action));
    assert.equal(blocking.blockerOf(running.state, target), host);
    const combined = effects.composeEffect({
        id: "test/costly-stun", group: null, initialize: () => ({}),
        onInstall: state => sp.pay(state, host, 5).state,
    }, [stun, {
        id: "test/probe", group: null, initialize: () => ({}),
        onInstall() { assert.fail("component installed after interception"); },
    }]);
    const incoming = effects.install(running.state, host, combined, effectInitial);
    assert.equal(incoming.value, intercepted);
    assert.equal(incoming.value.get(incoming.state), undefined);
    assert.equal(prior.value.get(incoming.state).lifecycle, "INACTIVE");
    assert.equal(host.get(incoming.state).skill.sp.value, 5);
    assert.equal(running.value.get(incoming.state).lifecycle, "ACTIVE");
    assert.equal(blocking.blockerOf(incoming.state, target), host);
});

test("disarm interrupts only normal attacks and overlapping sources withdraw independently", () => {
    const content = actor([]);
    const attack = { ...content.action, id: "attack", normalAttack: true, applyWay: "MELEE" };
    const other = { ...attack, id: "other", normalAttack: false };
    let state = controlBattle(withActions(content, [attack, other]));
    const host = units.ref(get(state, 0));
    const enemy = units.ref(get(state, 1));
    state = blocking.search(state, host);
    const attacking = actions.start(state, actionRef(state, host, attack));
    const independent = actions.start(attacking.state, actionRef(attacking.state, host, other));
    const first = effects.install(independent.state, host, disarm, timed(2));
    const second = effects.install(first.state, host, disarm, timed(4));
    state = second.state;
    assert.equal(attacking.value.get(state), undefined);
    assert.equal(independent.value.get(state).lifecycle, "ACTIVE");
    assert.equal(actions.start(state, actionRef(state, host, attack)).value, null);
    assert.equal(canMove(state, host), true);
    assert.equal(blocking.blockerOf(state, enemy), host);
    assert.notEqual(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);

    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(actions.start(state, actionRef(state, host, attack)).value, null);
    state = effects.remove(state, second.value);
    assert.notEqual(actions.start(state, actionRef(state, host, attack)).value, null);
});

test("small sleep blocks attack and ability starts until its own immunity suppresses it", () => {
    const content = actor([]);
    const attack = { ...content.action, id: "attack", normalAttack: true };
    const ability = { ...content.action, id: "ability" };
    const { state, host } = controlFixture(withActions(content, [attack, ability]));
    const sleeping = effects.install(state, host, doze, effectInitial);
    const attackRef = actionRef(sleeping.state, host, attack);
    const abilityRef = actionRef(sleeping.state, host, ability);
    assert.equal(isDozing(sleeping.state, host), true);
    assert.equal(actions.start(sleeping.state, attackRef).value, null);
    assert.equal(actions.start(sleeping.state, abilityRef).value, null);

    const immune = effects.install(sleeping.state, host, dozeImmunity, effectInitial);
    assert.equal(isDozing(immune.state, host), false);
    assert.notEqual(actions.start(immune.state, attackRef).value, null);
    assert.notEqual(actions.start(immune.state, abilityRef).value, null);
});

test("tremble restricts new normal attacks only while blocked, without interrupting existing executions", () => {
    const content = actor([]);
    const attack = { ...content.action, id: "attack", normalAttack: true };
    const replacement = { ...content.action, id: "replacement", normalAttack: true };
    const other = { ...content.action, id: "other" };
    const { blocker: blockerDefinition, ...definition } = withActions(content, [attack, replacement, other]).definition;
    let state = battle([
        { hooks: Hooks.empty(), definition: { id: "blocker", blocker: blockerDefinition, hooks: Hooks.empty() }, position: [1, 1], initial: {} },
        { hooks: Hooks.empty(), definition: { ...definition, layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [1.5, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
    ]);
    const owner = units.ref(get(state, 0));
    const host = units.ref(get(state, 1));
    const normal = actionRef(state, host, attack);
    const replacing = actionRef(state, host, replacement);
    state = blocking.search(state, owner);
    assert.equal(blocking.blockerOf(state, host), owner);
    const started = actions.start(state, normal);
    const first = effects.install(started.state, host, tremble, timed(2));
    const second = effects.install(first.state, host, tremble, timed(4));
    state = second.state;
    assert.equal(started.value.get(state).lifecycle, "ACTIVE");
    assert.equal(blocking.blockerOf(state, host), owner);
    assert.equal(actions.start(state, replacing).value, null);
    assert.notEqual(actions.start(state, actionRef(state, host, other)).value, null);
    assert.notEqual(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);
    assert.equal(host.get(facing.turn(state, host, "LEFT")).facing.direction, "LEFT");
    state = actions.finish(state, started.value);
    assert.equal(actions.start(state, normal).value, null);

    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(actions.start(state, normal).value, null);
    state = effects.setEnabled(state, second.value, false);
    assert.notEqual(actions.start(state, normal).value, null);
    state = effects.setEnabled(state, second.value, true);
    assert.equal(actions.start(state, normal).value, null);

    state = blocking.release(state, blocking.relations(state, host));
    assert.equal(isTrembling(state, host), true);
    const unblocked = actions.start(state, normal);
    assert.notEqual(unblocked.value, null);
    assert.equal(canMove(state, host), true);
    state = blocking.search(unblocked.state, owner);
    assert.equal(blocking.blockerOf(state, host), owner);
    assert.equal(unblocked.value.get(state).lifecycle, "ACTIVE");
    assert.equal(actions.start(state, replacing).value, null);
    state = advance(state, 4);
    assert.equal(second.value.get(state), undefined);
    assert.notEqual(actions.start(state, replacing).value, null);

    const shaken = effects.install(state, host, tremble, effectInitial);
    const disarmed = effects.install(shaken.state, host, disarm, effectInitial);
    state = effects.install(disarmed.state, host, trembleImmunity, effectInitial).state;
    assert.equal(shaken.value.get(state).lifecycle, "INACTIVE");
    assert.equal(isTrembling(state, host), false);
    assert.equal(actions.start(state, replacing).value, null);
    state = effects.install(state, host, trembleAnti, effectInitial).state;
    assert.equal(shaken.value.get(state), undefined);
    assert.equal(effects.install(state, host, tremble, effectInitial).value, null);
    assert.equal(actions.start(state, replacing).value, null);
    state = effects.remove(state, disarmed.value);
    assert.notEqual(actions.start(state, replacing).value, null);
});

test("tremble does not restrict a blocker attacking an enemy it is blocking", () => {
    const content = actor([]);
    const attack = { ...content.action, normalAttack: true };
    let state = controlBattle(withActions(content, [attack]));
    const host = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = blocking.search(state, host);
    state = effects.install(state, host, tremble, effectInitial).state;
    assert.equal(blocking.blockerOf(state, target), host);
    assert.notEqual(actions.start(state, actionRef(state, host, attack)).value, null);
});

test("invincibility temporarily suppresses disarm without removing it or its clock", () => {
    const content = actor([]);
    const attack = { ...content.action, normalAttack: true };
    let state = controlBattle(withActions(content, [attack]));
    const host = units.ref(get(state, 0));
    const first = effects.install(state, host, invincible, effectInitial);
    const protection = effects.composeEffect({
        id: "test/protection", group: null, initialize: () => ({}),
        onDisable(current) {
            assert.equal(isInvincible(current, host), false);
            return current;
        },
    }, [{ ...invincible }]);
    const second = effects.install(first.state, host, protection, effectInitial);
    const attacking = actions.start(second.state, actionRef(second.state, host, attack));
    const disabled = effects.install(attacking.state, host, disarm, timed(3));
    state = disabled.state;
    assert.equal(disabled.value.get(state).lifecycle, "INACTIVE");
    assert.equal(disabled.value.get(state).enabled, true);
    assert.equal(isDisarmed(state, host), false);
    assert.equal(attacking.value.get(state).lifecycle, "ACTIVE");

    state = effects.remove(state, first.value);
    assert.equal(attacking.value.get(state).lifecycle, "ACTIVE");
    state = effects.remove(state, second.value);
    assert.equal(disabled.value.get(state).lifecycle, "ACTIVE");
    assert.equal(isDisarmed(state, host), true);
    assert.equal(attacking.value.get(state), undefined);
    const protectedAgain = effects.install(state, host, invincible, effectInitial);
    assert.equal(disabled.value.get(protectedAgain.state).lifecycle, "INACTIVE");
    const resumed = actions.start(protectedAgain.state, actionRef(protectedAgain.state, host, attack));
    assert.notEqual(resumed.value, null);
    state = advance(resumed.state, 3);
    assert.equal(disabled.value.get(state), undefined);
    state = effects.remove(state, protectedAgain.value);
    assert.equal(resumed.value.get(state).lifecycle, "ACTIVE");
});

test("disarm stops cancelling later executions after an interruption grants invincibility", () => {
    const content = actor([]);
    const first = {
        ...content.action,
        id: "first",
        normalAttack: true,
        onEnd: (state, host) => effects.install(state, host, invincible, effectInitial).state,
    };
    const second = { ...content.action, id: "second", normalAttack: true };
    let state = controlBattle(withActions(content, [first, second]));
    const host = units.ref(get(state, 0));
    const a = actions.start(state, actionRef(state, host, first));
    const b = actions.start(a.state, actionRef(a.state, host, second));
    const controlled = effects.install(b.state, host, disarm, effectInitial);
    state = controlled.state;
    assert.equal(controlled.value.get(state).lifecycle, "INACTIVE");
    assert.equal(a.value.get(state), undefined);
    assert.equal(b.value.get(state).lifecycle, "ACTIVE");
    state = effects.remove(state, effects.ref(active(state, host, invincible)[0]));
    assert.equal(controlled.value.get(state).lifecycle, "ACTIVE");
    assert.equal(b.value.get(state), undefined);
});

test("published invincibility allows attack starts before overlapping disarm effects finish disabling", () => {
    const content = actor([]);
    const attack = { ...content.action, normalAttack: true };
    let state = controlBattle(withActions(content, [attack]));
    const host = units.ref(get(state, 0));
    const observer = {
        id: "invincibility-observer",
        group: null,
        initialize: () => ({}),
        canEnable: (state, self) => !isInvincible(state, self.ref.host),
        onDisable(state, self) {
            assert.equal(active(state, self.ref.host, disarm).length, 2);
            const started = actions.start(state, actionRef(state, host, attack));
            assert.notEqual(started.value, null);
            return started.state;
        },
    };
    state = effects.install(state, host, observer, effectInitial).state;
    state = effects.install(state, host, disarm, effectInitial).state;
    state = effects.install(state, host, disarm, effectInitial).state;
    assert.equal(actions.start(state, actionRef(state, host, attack)).value, null);
    state = effects.install(state, host, invincible, effectInitial).state;
    assert.equal(active(state, host, disarm).length, 0);
    assert.equal(actions.hasExecution(state, host, attack.id), true);
});

test("silence applies the declared start and interruption responses only", () => {
    const content = actor([]);
    const startOnly = silenceableAction({ ...content.action, id: "start-only" }, "BLOCK_START");
    const interruptOnly = silenceableAction({ ...content.action, id: "interrupt-only" }, "INTERRUPT");
    const both = silenceableAction({ ...content.action, id: "both" }, "BLOCK_START_AND_INTERRUPT");
    const other = { ...content.action, id: "other", normalAttack: true };
    let state = controlBattle(withActions(content, [startOnly, interruptOnly, both, other]));
    const host = units.ref(get(state, 0));
    const a = actions.start(state, actionRef(state, host, startOnly));
    const b = actions.start(a.state, actionRef(a.state, host, interruptOnly));
    const c = actions.start(b.state, actionRef(b.state, host, both));
    const d = actions.start(c.state, actionRef(c.state, host, other));
    const silenced = effects.install(d.state, host, silence, effectInitial);
    state = silenced.state;
    assert.equal(isSilenced(state, host), true);
    assert.equal(a.value.get(state).lifecycle, "ACTIVE");
    assert.equal(b.value.get(state), undefined);
    assert.equal(c.value.get(state), undefined);
    assert.equal(d.value.get(state).lifecycle, "ACTIVE");
    state = actions.finish(state, a.value);
    assert.equal(actions.start(state, actionRef(state, host, startOnly)).value, null);
    assert.notEqual(actions.start(state, actionRef(state, host, interruptOnly)).value, null);
    assert.equal(actions.start(state, actionRef(state, host, both)).value, null);
    state = effects.remove(state, silenced.value);
    assert.notEqual(actions.start(state, actionRef(state, host, both)).value, null);
});

test("silence and silence immunity independently retain their sources, with no loss of effect intent", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    const talent = silenceable({
        id: "silenceable-talent",
        group: null,
        initialize: () => ({ ticks: 0 }),
        onTick: (state, self) => effects.setState(state, effects.ref(self), { ticks: self.state.ticks + 1 }),
    });
    const firstTalent = effects.install(state, host, talent, timed(12));
    const first = effects.install(firstTalent.state, host, silence, timed(4));
    const second = effects.install(first.state, host, silence, timed(6));
    state = advance(second.state, 1);
    assert.equal(firstTalent.value.get(state).lifecycle, "INACTIVE");
    assert.equal(firstTalent.value.get(state).state.ticks, 0);
    const newTalent = effects.install(state, host, talent, { ...effectInitial, enabled: false });
    state = effects.setEnabled(newTalent.state, newTalent.value, true);
    assert.equal(newTalent.value.get(state).lifecycle, "INACTIVE");
    const immune1 = effects.install(state, host, silenceImmunity, effectInitial);
    const immune2 = effects.install(immune1.state, host, silenceImmunity, effectInitial);
    state = immune2.state;
    assert.equal(isSilenced(state, host), false);
    assert.equal(firstTalent.value.get(state).lifecycle, "ACTIVE");
    assert.equal(newTalent.value.get(state).lifecycle, "ACTIVE");
    state = effects.setEnabled(state, newTalent.value, false);
    state = effects.remove(state, immune1.value);
    assert.equal(isSilenced(state, host), false);
    state = advance(state, 2);
    assert.equal(firstTalent.value.get(state).state.ticks, 1);
    state = effects.remove(state, immune2.value);
    assert.equal(isSilenced(state, host), true);
    assert.equal(firstTalent.value.get(state).lifecycle, "INACTIVE");
    state = advance(state, 4);
    assert.equal(isSilenced(state, host), true);
    state = advance(state, 6);
    assert.equal(isSilenced(state, host), false);
    assert.equal(firstTalent.value.get(state).lifecycle, "ACTIVE");
    assert.equal(newTalent.value.get(state).lifecycle, "INACTIVE");
});

test("control suppression coordinates immediately and preserves the same effect and countdown", () => {
    let { state, host } = controlFixture(actor([]));
    const talent = suppressWhile({
        id: "controlled-talent",
        group: null,
        initialize: () => ({ ticks: 0 }),
        onTick: (state, self) => effects.setState(state, self.ref, { ticks: self.state.ticks + 1 }),
    }, ["STUN", "FROZEN"]);
    const installed = effects.install(state, host, talent, timed(20));
    state = advance(installed.state, 1);
    assert.equal(installed.value.get(state).state.ticks, 1);

    const stunned = effects.install(state, host, silenceable(stun), timed(2));
    state = stunned.state;
    assert.equal(isStunned(state, host), true);
    assert.equal(installed.value.get(state).lifecycle, "INACTIVE");

    const enemyFreeze = effects.install(state, host, frozenForEnemy, timed(2));
    state = effects.remove(enemyFreeze.state, stunned.value);
    assert.equal(isStunned(state, host), false);
    assert.equal(installed.value.get(state).lifecycle, "INACTIVE");
    state = advance(state, state.tick + 1);
    state = effects.remove(state, enemyFreeze.value);
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    assert.equal(installed.value.get(state).state.ticks, 1);
    assert.equal(installed.value.get(state).expiration.remaining, 18);
    state = advance(state, 3);
    assert.equal(installed.value.get(state).state.ticks, 2);

    for (const control of [frozenHolder, frozenForAlly]) {
        const applied = effects.install(state, host, control, timed(2));
        assert.equal(installed.value.get(applied.state).lifecycle, "INACTIVE");
    }
});

test("published silence immunity permits starts before overlapping silence instances finish disabling", () => {
    const content = actor([]);
    const action = silenceableAction(content.action, "BLOCK_START");
    let state = controlBattle(withActions(content, [action]));
    const host = units.ref(get(state, 0));
    const observer = {
        id: "immunity-observer",
        group: null,
        initialize: () => ({}),
        canEnable: (state, self) => active(state, self.ref.host, silenceImmunity).length === 0,
        onDisable(state, self) {
            assert.equal(active(state, self.ref.host, silence).length, 2);
            assert.equal(isSilenced(state, host), false);
            const started = actions.start(state, actionRef(state, host, action));
            assert.notEqual(started.value, null);
            const skill = skills.activate(started.state, skills.ref(host.get(started.state).skill), null);
            assert.notEqual(skill.value, null);
            return skill.state;
        },
    };
    state = effects.install(state, host, observer, effectInitial).state;
    state = effects.install(state, host, silence, effectInitial).state;
    state = effects.install(state, host, silence, effectInitial).state;
    assert.equal(actions.start(state, actionRef(state, host, action)).value, null);
    assert.equal(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);
    state = effects.install(state, host, silenceImmunity, effectInitial).state;
    assert.equal(active(state, host, silence).length, 0);
    assert.equal(actions.hasExecution(state, host, action.id), true);
    assert.equal(host.get(state).skill.activation?.lifecycle, "ACTIVE");
});

test("silence does not continue cancelling after an interruptible execution grants silence immunity", () => {
    const content = actor([]);
    const first = silenceableAction({
        ...content.action,
        id: "first",
        onEnd: (state, host) => effects.install(state, host, silenceImmunity, effectInitial).state,
    }, "INTERRUPT");
    const second = silenceableAction({ ...content.action, id: "second" }, "INTERRUPT");
    let state = controlBattle(withActions(content, [first, second]));
    const host = units.ref(get(state, 0));
    const a = actions.start(state, actionRef(state, host, first));
    const b = actions.start(a.state, actionRef(a.state, host, second));
    const controlled = effects.install(b.state, host, silence, effectInitial);
    state = controlled.state;
    assert.equal(isSilenced(state, host), false);
    assert.equal(controlled.value.get(state).lifecycle, "INACTIVE");
    assert.equal(a.value.get(state), undefined);
    assert.equal(b.value.get(state).lifecycle, "ACTIVE");
});

test("a suppressed effect granting silence immunity during onDisable resumes before interruption", () => {
    const content = actor([]);
    const action = silenceableAction(content.action, "INTERRUPT");
    let state = controlBattle(withActions(content, [action]));
    const host = units.ref(get(state, 0));
    const talent = silenceable({
        id: "talent",
        group: null,
        initialize: () => ({}),
        onDisable: (state, self) => effects.install(state, self.ref.host, silenceImmunity, effectInitial).state,
    });
    const installed = effects.install(state, host, talent, effectInitial);
    const started = actions.start(installed.state, actionRef(installed.state, host, action));
    const applied = effects.install(started.state, host, silence, effectInitial);
    state = applied.state;
    assert.equal(applied.value.get(state).lifecycle, "INACTIVE");
    assert.equal(isSilenced(state, host), false);
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    assert.equal(started.value.get(state).lifecycle, "ACTIVE");
});

test("silenceable retains an existing enable condition and does not restore on host departure", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    let enabled = 0;
    const talent = silenceable({
        id: "talent",
        group: null,
        initialize: () => ({}),
        canEnable: state => state.tick > 0,
        onEnable(state) { enabled++; return state; },
    });
    const suppressed = effects.install(state, host, silence, effectInitial);
    const installed = effects.install(suppressed.state, host, talent, effectInitial);
    state = effects.remove(installed.state, suppressed.value);
    assert.equal(installed.value.get(state).lifecycle, "INACTIVE");
    state = effects.reconcile(advance(state, 1), host);
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    state = effects.install(state, host, silence, effectInitial).state;
    assert.equal(installed.value.get(state).lifecycle, "INACTIVE");
    state = units.remove(state, host, { reason: "SCRIPT" });
    assert.equal(installed.value.get(state), undefined);
    assert.equal(enabled, 1);
});

test("true silence and static skill activation prevention keep separate restriction identities", () => {
    let state = controlBattle(actor([silenceRestriction]));
    const host = units.ref(get(state, 0));
    const skill = skills.ref(host.get(state).skill);
    const talent = silenceable({ id: "talent", group: null, initialize: () => ({}) });
    const installed = effects.install(state, host, talent, effectInitial);
    const staticBlock = effects.install(installed.state, host, blockSkillActivation, effectInitial);
    state = staticBlock.state;
    assert.equal(isSilenced(state, host), false);
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    assert.equal(skills.activate(state, skill, null).value, null);
    state = effects.remove(state, staticBlock.value);
    const silenced = effects.install(state, host, silence, effectInitial);
    state = silenced.state;
    assert.equal(isSilenced(state, host), true);
    assert.equal(installed.value.get(state).lifecycle, "INACTIVE");
    const activated = skills.activate(state, skill, null);
    assert.notEqual(activated.value, null);
    const afterActivation = effects.install(activated.state, host, blockSkillActivation, effectInitial).state;
    assert.equal(activated.value.get(afterActivation).lifecycle, "ACTIVE");

    state = effects.install(state, host, blockSkillActivation, effectInitial).state;
    state = effects.install(state, host, silenceImmunity, effectInitial).state;
    assert.equal(installed.value.get(state).lifecycle, "ACTIVE");
    assert.equal(skills.activate(state, skill, null).value, null);
    state = effects.install(state, host, silenceAnti, effectInitial).state;
    assert.equal(silenced.value.get(state), undefined);
    assert.equal(effects.install(state, host, silence, effectInitial).value, null);
    assert.equal(skills.activate(state, skill, null).value, null);
});

test("stun interrupts the current action, suppresses its affected capabilities, and withdraws only its own restrictions", () => {
    const endings = [];
    const content = actor([], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = battle([
        { hooks: Hooks.empty(), definition: content.definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "blockable", hooks: Hooks.empty(), layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }, position: [1.5, 1] },
    ]);
    const source = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    const action = actions.ref(source.get(state).action.actions.get(content.action));
    const skill = skills.ref(source.get(state).skill);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, target).id, source.id);
    const started = actions.start(state, action);
    state = sp.pay(started.state, source, 5).state;
    const first = effects.install(state, source, stun, effectInitial);
    const second = effects.install(first.state, source, stun, effectInitial);
    state = second.state;

    assert.deepEqual(endings, [{ type: "CANCELLED", reason: "INTERRUPTED" }]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(canMove(state, source), false);
    assert.equal(facing.turn(state, source, "LEFT"), state);
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = sp.recover(state, source, "TIME", 5).state;
    assert.equal(get(state, 0).skill.sp.value, 10);
    assert.equal(skills.activate(state, skill, null).value, null);

    state = effects.setEnabled(state, first.value, false);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(facing.turn(state, source, "LEFT"), state);
    state = effects.remove(state, second.value);
    state = { ...state, tick: 1 };
    assert.notEqual(actions.start(state, action).value, null);
    assert.equal(canMove(state, source), true);
    state = facing.turn(state, source, "LEFT");
    assert.equal(get(state, 0).facing.direction, "LEFT");
    assert.notEqual(skills.activate(state, skill, null).value, null);
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, target).id, source.id);
});

test("skill activation prevention and SP recovery prevention are independent, without silence", () => {
    const content = actor([]);
    let state = battle([{ hooks: Hooks.empty(), definition: content.definition, position: [1, 1], initial: { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } } }]);
    const source = units.ref(get(state, 0));
    const skill = skills.ref(source.get(state).skill);
    const parent = effects.install(state, source, { id: "combined-control", group: null, initialize: () => ({}) }, effectInitial);
    const scopes = [parent.value];
    const silenced = effects.install(parent.state, source, blockSkillActivation, { ...effectInitial, scopes });
    state = silenced.state;
    assert.equal(isSilenced(state, source), false);
    assert.equal(skills.activate(state, skill, null).value, null);
    assert.notEqual(actions.start(state, actions.ref(source.get(state).action.actions.get(content.action))).value, null);

    state = sp.pay(state, source, 1).state;
    const blocked = effects.install(state, source, blockSpRecovery, { ...effectInitial, scopes });
    state = blocked.state;
    assert.equal(sp.recover(state, source, "EXTERNAL", 1).value.type, "REJECTED");
    state = effects.setEnabled(state, blocked.value, false);
    state = sp.recover(state, source, "EXTERNAL", 1).state;
    assert.equal(get(state, 0).skill.sp.value, 10);
    assert.equal(skills.activate(state, skill, null).value, null);
    state = effects.remove(state, parent.value);
    assert.notEqual(skills.activate(state, skill, null).value, null);
});

test("a skill can ignore every stun source for activation while static skill prevention, SP and other stun constraints remain", () => {
    const content = actor([stunRestriction]);
    let state = controlBattle(content);
    const source = units.ref(get(state, 0));
    const reference = skills.ref(source.get(state).skill);
    const first = effects.install(state, source, stun, effectInitial);
    const second = effects.install(first.state, source, stun, effectInitial);
    const silenced = effects.install(second.state, source, blockSkillActivation, effectInitial);
    state = silenced.state;
    const rejected = skills.activate(state, reference, null);
    assert.equal(rejected.value, null);
    state = effects.remove(state, silenced.value);
    state = sp.pay(state, source, 5).state;
    const insufficient = skills.activate(state, reference, null);
    assert.equal(insufficient.value, null);
    state = sp.recover(state, source, "TIME", 5).state;
    const activated = skills.activate(state, reference, null);
    state = activated.state;
    assert.notEqual(activated.value, null);
    assert.equal(actions.start(state, actions.ref(source.get(state).action.actions.get(content.action))).value, null);
    assert.equal(canMove(state, source), false);
});

test("overlapping bind instances restrict only locomotion and withdraw independently", () => {
    const endings = [];
    const content = actor([], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = controlBattle(content);
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    const action = actions.ref(host.get(state).action.actions.get(content.action));
    state = blocking.search(state, host);
    const started = actions.start(state, action);
    const first = effects.install(started.state, host, bind, timed(2));
    const second = effects.install(first.state, host, bind, timed(4));
    state = second.state;

    assert.equal(canMove(state, host), false);
    assert.equal(moveSpeed(state, host), 1);
    assert.deepEqual(endings, []);
    assert.notEqual(started.value.get(state), undefined);
    assert.equal(blocking.blockerOf(state, other).id, host.id);
    assert.equal(host.get(facing.turn(state, host, "LEFT")).facing.direction, "LEFT");
    assert.notEqual(skills.activate(state, skills.ref(host.get(state).skill), null).value, null);

    state = effects.setEnabled(state, first.value, false);
    assert.equal(canMove(state, host), false);
    state = effects.setEnabled(state, first.value, true);
    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(canMove(state, host), false);
    state = effects.remove(state, second.value, "CANCELLED");
    assert.equal(canMove(state, host), true);
});

test("slowdown stacks refresh per source and the strongest remaining source drives all four rates", () => {
    const { state, host, target: source } = controlFixture(actor([]));
    const other = spawn(state, { id: "other", hooks: Hooks.empty() }, [2, 1]);
    const slow = slowDown({ key: "test", ratioPerStack: 0.25, maxStacks: 2 });
    const status = effects.install(other.state, host, bind, { ...timed(20), resistable: true });
    const rates = current => {
        const unit = host.get(current);
        return [moveSpeed(current, host), actions.resolveSpeed(unit), actions.resolveTimeRate(unit),
            effects.resolveRate(current, status.value.get(current))];
    };
    const short = { ...timed(3), source, stackCount: 1 };
    const steady = slowDown({ key: "test", ratioPerStack: 0.375, maxStacks: 1 });
    const first = effects.install(status.state, host, slow, short);
    let work = effects.install(first.state, host, steady, { ...timed(8), source: other.ref, stackCount: 1 }).state;
    assert.deepEqual(rates(work), [0.625, 62.5, 0.625, 0.625]);
    work = effects.install(work, host, slow, short).state;
    assert.deepEqual(rates(work), [0.5, 50, 0.5, 0.5]);

    const refreshed = effects.install(advance(work, 1), host, slow, short);
    assert.equal(refreshed.value, first.value);
    work = advance(refreshed.state, 3);
    assert.deepEqual(rates(work), [0.5, 50, 0.5, 0.5]);
    work = advance(work, 4);
    assert.equal(isSlowedDown(work, host), true);
    assert.deepEqual(rates(work), [0.625, 62.5, 0.625, 0.625]);
    work = advance(work, 8);
    assert.equal(isSlowedDown(work, host), false);
    assert.deepEqual(rates(work), [1, 100, 1, 1]);
});

test("slowdown excludes its own mechanism from slowing but still accepts resistance", () => {
    const { state, host } = controlFixture(actor([]));
    const provider = effects.install(state, host, resistance(0.5), effectInitial);
    const slow = slowDown({ key: "test", ratioPerStack: 0.5, maxStacks: 1 });
    const applied = effects.install(provider.state, host, slow, { ...timed(8), resistable: true, stackCount: 1 });
    const status = effects.install(applied.state, host, bind, { ...timed(8), resistable: true });
    const ordinary = effects.install(status.state, host, bind, timed(8));
    let work = advance(ordinary.state, 1);
    assert.equal(applied.value.get(work).expiration.remaining, 6);
    assert.equal(status.value.get(work).expiration.remaining, 7);
    work = advance(effects.remove(work, provider.value), 2);
    assert.equal(status.value.get(work).expiration.remaining, 6.5);
    assert.equal(ordinary.value.get(work).expiration.remaining, 6);
});

test("overlapping sluggish instances impose one speed multiplier without restricting movement", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    state = units.update(state, host, setSpeedContribution({ id: "speed-scaler", group: null, value: [modifier({ finalScaler: 0.5 })] }));
    const first = effects.install(state, host, sluggish, timed(2));
    const second = effects.install(first.state, host, sluggish, { ...effectInitial, expiration: { type: "DEADLINE", tick: 4 } });
    state = second.state;

    assert.notEqual(first.value, second.value);
    assert.equal(first.value.get(state).lifecycle, "ACTIVE");
    assert.equal(second.value.get(state).lifecycle, "INACTIVE");
    assert.equal(moveSpeed(state, host), 0.1);
    assert.equal(canMove(state, host), true);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = advance(state, 2);
    assert.equal(first.value.get(state), undefined);
    assert.equal(second.value.get(state).lifecycle, "ACTIVE");
    assert.equal(moveSpeed(state, host), 0.1);
    state = effects.setEnabled(state, second.value, false);
    assert.equal(moveSpeed(state, host), 0.5);
    state = effects.setEnabled(state, second.value, true);
    assert.equal(moveSpeed(state, host), 0.1);
    state = advance(state, 4);
    assert.equal(second.value.get(state), undefined);
    assert.equal(moveSpeed(state, host), 0.5);
    state = units.update(state, host, removeSpeedContribution("speed-scaler"));
    assert.equal(moveSpeed(state, host), 1);
});

test("Enemy-target Cold pairs into independently scoped derived freezes without consuming either root", () => {
    const endings = [];
    const content = actor([stunRestriction], (state, _source, _self, _action, end) => { endings.push(end); return state; });
    let state = controlBattle(content);
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    const action = actions.ref(host.get(state).action.actions.get(content.action));
    const skill = skills.ref(host.get(state).skill);
    state = blocking.search(state, host);
    const started = actions.start(state, action);

    state = applyColdForEnemy(started.state, host, other, 6);
    assert.equal(active(state, host, coldForEnemy).length, 1);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    assert.notEqual(started.value.get(state), undefined);
    assert.equal(canMove(state, host), true);
    state = advance(state, 2);
    state = applyColdForEnemy(state, host, null, 2);
    assert.equal(active(state, host, coldForEnemy).length, 2);
    assert.equal(active(state, host, frozenHolder).length, 2);
    assert.equal(isCold(state, host), true);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    assert.deepEqual(endings, [{ type: "CANCELLED", reason: "INTERRUPTED" }]);
    assert.equal(started.value.get(state), undefined);
    assert.equal(actions.start(state, action).value, null);
    assert.equal(skills.activate(state, skill, null).value, null);
    assert.equal(canMove(state, host), false);
    assert.equal(facing.turn(state, host, "LEFT"), state);
    assert.equal(blocking.blockerOf(state, other), undefined);

    state = advance(state, 3);
    state = applyColdForEnemy(state, host, null, 2);
    assert.equal(active(state, host, coldForEnemy).length, 3);
    assert.equal(active(state, host, frozenHolder).length, 2);
    state = applyColdForEnemy(state, host, other, 6);
    assert.equal(active(state, host, coldForEnemy).length, 4);
    assert.equal(active(state, host, frozenHolder).length, 4);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    state = advance(state, 6);
    assert.equal(active(state, host, frozenHolder).length, 1);
    assert.equal(canMove(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    state = advance(state, 9);
    assert.equal(active(state, host, frozenHolder).length, 0);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    assert.equal(canMove(state, host), true);
    assert.notEqual(actions.start(state, action).value, null);
    assert.notEqual(skills.activate(state, skill, null).value, null);
});

test("Ally-target Cold converts with incoming duration and source; freeze refresh retains its source and never shortens", () => {
    let state = controlBattle(actor([]), "ALLY");
    const host = units.ref(get(state, 0));

    const source = units.ref(get(state, 1));
    state = applyColdForAlly(state, host, null, 10);
    assert.equal(isCold(state, host), true);
    state = advance(state, 1);
    state = applyColdForAlly(state, host, source, 3);
    assert.equal(active(state, host, coldForAlly).length, 0);
    assert.equal(isCold(state, host), false);
    const freeze = effects.ref(active(state, host, frozenForAlly)[0]);
    assert.equal(freeze.get(state).source, source);
    assert.equal(isFrozen(state, host), true);
    assert.equal(canMove(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    state = applyColdForAlly(state, host, null, 1);
    assert.equal(freeze.get(state).source, source);
    state = advance(state, 3);
    assert.equal(freeze.get(state).lifecycle, "ACTIVE");
    state = advance(state, 4);
    assert.equal(freeze.get(state), undefined);
    assert.equal(canMove(state, host), true);

    state = applyColdForAlly(state, host, null, 2);
    state = applyColdForAlly(state, host, source, 3);
    const refreshed = effects.ref(active(state, host, frozenForAlly)[0]);
    state = advance(state, 5);
    state = applyColdForAlly(state, host, null, 5);
    assert.equal(active(state, host, coldForAlly).length, 0);
    assert.equal(active(state, host, frozenForAlly).length, 1);
    assert.equal(refreshed.get(state).source, source);
    assert.equal(refreshed.get(state).expiration.remaining, 5);
    state = advance(state, 9);
    assert.equal(canMove(state, host), false);
    state = advance(state, 10);
    assert.equal(active(state, host, frozenForAlly).length, 0);
    assert.equal(canMove(state, host), true);
});

test("Enemy-target and ally-target Cold do not pair with each other or stack ASPD penalties; freeze outputs depend on template", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    state = applyColdForEnemy(state, host, null, 5);
    const pairCold = effects.ref(active(state, host, coldForEnemy)[0]);
    state = applyColdForAlly(state, host, null, 8);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    assert.equal(active(state, host, coldForAlly).length, 1);
    assert.equal(canMove(state, host), true);
    state = effects.setEnabled(state, pairCold, false);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    state = effects.setEnabled(state, pairCold, true);
    state = applyColdForEnemy(state, host, null, 2);
    const pairFreezes = active(state, host, frozenHolder).map(effects.ref);
    assert.equal(active(state, host, coldForAlly).length, 1);

    state = applyColdForAlly(state, host, null, 6);
    const refreshFreeze = effects.ref(active(state, host, frozenForAlly)[0]);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    for (const freeze of pairFreezes) state = effects.setEnabled(state, freeze, false);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(canMove(state, host), false);
    state = effects.remove(state, refreshFreeze, "CANCELLED");
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(canMove(state, host), true);
    for (const freeze of pairFreezes) state = effects.setEnabled(state, freeze, true);
    assert.equal(resolveResistance(state, host.get(state)), 35);
    assert.equal(canMove(state, host), false);
    state = advance(state, 5);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(canMove(state, host), true);
});

test("clearing all Frozen Holders leaves spent Cold roots and an independent direct freeze", () => {
    const { state: initial, host, target } = controlFixture(actor([]));
    let state = applyColdForEnemy(initial, host, target, 6);
    state = applyColdForEnemy(state, host, host, 6);
    const roots = active(state, host, coldForEnemy).map(effects.ref);
    const holders = active(state, host, frozenHolder);
    assert.deepEqual(new Set(holders.map(effect => effect.source)), new Set([target, host]));
    const direct = effects.install(state, host, frozenForEnemy, { ...timed(2), source: target });
    assert.equal(resolveResistance(direct.state, host.get(direct.state)), 35);

    state = effects.removeMatching(direct.state, host, effect => effect.definition.id === frozenHolder.id, "PURIFIED");
    for (const holder of holders) assert.equal(effects.ref(holder).get(state), undefined);
    for (const root of roots) assert.equal(root.get(state).lifecycle, "ACTIVE");
    assert.equal(direct.value.get(state).lifecycle, "ACTIVE");
    assert.equal(isFrozen(state, host), true);
    assert.equal(resolveResistance(state, host.get(state)), 35);

    state = advance(state, 2);
    assert.equal(isFrozen(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    state = applyColdForEnemy(state, host, target, 3);
    assert.equal(active(state, host, frozenHolder).length, 0);
});

test("Frozen immunity suppresses both enemy freezes and restores only surviving instances", () => {
    // The timer and resistance output follow the template, not current side.
    const { state: initial, host } = controlFixture(actor([]), "ALLY");
    let state = applyColdForEnemy(initial, host, null, 4);
    state = applyColdForEnemy(state, host, null, 2);
    const holders = active(state, host, frozenHolder).map(effects.ref);
    const direct = effects.install(state, host, frozenForEnemy, timed(3));
    const immune = effects.install(direct.state, host, frozenImmunity, timed(10));
    state = immune.state;
    for (const freeze of [...holders, direct.value]) assert.equal(freeze.get(state).lifecycle, "INACTIVE");
    assert.equal(isFrozen(state, host), false);
    assert.equal(canMove(state, host), true);
    assert.equal(resolveResistance(state, host.get(state)), 50);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = advance(state, 2);
    const surviving = holders.filter(reference => reference.get(state));
    assert.equal(surviving.length, 1);
    state = effects.remove(state, immune.value);
    assert.equal(surviving[0].get(state).lifecycle, "ACTIVE");
    assert.equal(direct.value.get(state).lifecycle, "ACTIVE");
    assert.equal(isFrozen(state, host), true);
    assert.equal(canMove(state, host), false);
});

test("Frozen immunity does not restore enemy-target ASPD after Cold immunity ends its historical debuff while a derived freeze remains", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    const freezeImmune = effects.install(state, host, frozenImmunity, timed(10));
    state = applyColdForEnemy(freezeImmune.state, host, null, 5);
    state = applyColdForEnemy(state, host, null, 5);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    const immune = effects.install(state, host, coldImmunity, timed(10));
    assert.equal(actions.resolveSpeed(host.get(immune.state)), 100);
    state = effects.remove(immune.state, immune.value);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = effects.remove(state, freezeImmune.value);
    assert.equal(canMove(state, host), false);
    assert.equal(resolveResistance(state, host.get(state)), 35);
});

test("inactive cold cannot trigger freeze", () => {
    let state = controlBattle(actor([]));
    const host = units.ref(get(state, 0));
    const other = units.ref(get(state, 1));
    state = applyColdForEnemy(state, host, other, 8);
    assert.equal(applyColdForEnemy(state, host, other, 0), state);
    const disabled = effects.ref(active(state, host, coldForEnemy)[0]);
    state = effects.setEnabled(state, disabled, false);
    assert.equal(isCold(state, host), false);
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = applyColdForEnemy(state, host, other, 3);
    const current = effects.ref(active(state, host, coldForEnemy)[0]);
    assert.equal(active(state, host, frozenHolder).length, 0);
    assert.equal(actions.resolveSpeed(host.get(state)), 70);
    state = effects.remove(state, current, "CANCELLED");
    assert.equal(actions.resolveSpeed(host.get(state)), 100);
    state = effects.remove(state, disabled, "CANCELLED");
    state = applyColdForEnemy(state, host, other, 1);
    state = advance(state, 1);
    state = applyColdForEnemy(state, host, other, 3);
    assert.equal(active(state, host, frozenHolder).length, 0);
    state = applyColdForAlly(state, host, other, 3);
    state = applyColdForAlly(state, host, other, 5);

    state = units.remove(state, other, { reason: "SCRIPT" });
    assert.equal(active(state, host, coldForEnemy).length, 1);
    assert.equal(active(state, host, frozenForAlly).length, 1);
    state = applyColdForEnemy(state, host, other, 1);
    assert.equal(active(state, host, frozenHolder).length, 2);
});
