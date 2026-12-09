// Contract: [action](../../../docs/architecture/action.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { Hooks } from "../../../dist/core/hook.js";
import { step, isContentEvent } from "../../../dist/core/battle/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../dist/core/unit/capability/skill/index.js";
import { create as createStartup } from "../../../dist/content/common/actions/startup.js";
import { createRelease } from "../../../dist/content/common/actions/attack.js";
import { skillStartupStarted, skillStartupEnded } from "../../../dist/content/common/actions/event.js";

function fixture(onAttackEnd) {
    const opening = createStartup("startup", 3);
    const attack = createRelease({
        id: "attack", normalAttack: true, applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {
            data: {}, hitType: null, timing: {
                type: "FIXED", durationTicks: 3, triggers: [{ type: "RELEASE", offsetTicks: 2 }],
            },
        } }),
        output: state => state,
        ...(onAttackEnd === undefined ? {} : { onEnd: onAttackEnd }),
    });
    const independent = {
        id: "independent", normalAttack: false, applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: (state, _host, self) => actions.finish(state, actions.ref(self)),
    };
    const spawned = spawn(battle(), {
        id: "startup-fixture", hooks: Hooks.empty(), vitality: vitality(100),
        skill: { definition: {
            id: "skill", sp: null,
            initialize: state => ({ state, value: {} }),
            activation: {
                trigger: "MANUAL", startup: opening.id, requirement: 0, cost: 0,
                ignoreRestrictions: [],
                initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 10 } }),
            },
        } },
        action: {
            speed: attribute(100), interval: attribute(30), engagementAttack: null,
            definitions: [attack, independent, opening],
            select: state => ({ state, value: [attack.id] }),
        },
    }, [1, 1]);
    return { state: spawned.state, host: spawned.ref };
}

const action = (state, host, id) => host.get(state).action.actions.get(id);
const execution = (state, host, id) => action(state, host, id).execution;
const cue = (state, key) => state.events.findIndex(event => isContentEvent(event, key));

test("A skill startup cancels and locks normal attacks, not unrelated actions, then resumes attacking after cast", () => {
    const { state: initial, host } = fixture();
    let state = step(initial, []);
    const old = actions.ref(execution(state, host, "attack"));
    const requested = skills.request(state, skills.ref(host.get(state).skill));
    assert.equal(requested.value, true);
    state = requested.state;
    assert.equal(old.get(state), undefined);
    const cancelledAt = state.events.findIndex(event => event.type === "ACTION_CANCELLED");
    const startedAt = cue(state, skillStartupStarted);
    assert.ok(startedAt >= 0 && startedAt < cancelledAt);
    assert.equal(actions.canStart(state, actions.ref(action(state, host, "attack"))), false);
    assert.equal(actions.canStart(state, actions.ref(action(state, host, "independent"))), true);
    assert.equal(host.get(state).skill.activation, null);

    for (let i = 0; i < 3; i++) {
        state = step(state, []);
        assert.equal(execution(state, host, "attack"), null);
        assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    }
    state = step(state, []);
    assert.equal(execution(state, host, "startup"), null);
    assert.ok(execution(state, host, "attack"));
    const castAt = state.events.findIndex(event => event.type === "SKILL_ACTIVATED");
    assert.ok(castAt >= 0 && castAt < cue(state, skillStartupEnded));
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
});

test("Synchronous interruption during startup removes its restriction and publishes paired cues without a cast", () => {
    const { state: initial, host } = fixture((state, source) =>
        actions.cancel(state, actions.ref(skills.startupExecution(source.get(state))), "INTERRUPTED"));
    let state = step(initial, []);
    state = skills.request(state, skills.ref(host.get(state).skill)).state;
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(skills.startupExecution(host.get(state)), null);
    assert.equal(state.events.some(event => event.type === "SKILL_ACTIVATED"), false);
    const startedAt = cue(state, skillStartupStarted);
    assert.ok(startedAt >= 0 && startedAt < cue(state, skillStartupEnded));
    assert.equal(actions.canStart(state, actions.ref(action(state, host, "attack"))), true);
    state = step(state, []);
    assert.ok(execution(state, host, "attack"));
});
