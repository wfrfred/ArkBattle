import assert from "node:assert/strict";
import { before, test } from "node:test";
import { BattleRunner, BattleProjection } from "arkbattle-web/integration";
import { defineContentEvent, emitContentEvent } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { hasLayer, resolveType } from "arkbattle/core/unit/capability/layer/index.js";
import { resolveAttackPeriod } from "arkbattle/core/unit/capability/action/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { attackStarted, skillStartupStarted, skillStartupEnded } from "arkbattle/content/common/actions/event.js";
import { sandboxOptions, deploymentTiles, entranceTile, startPaused, loadSandbox } from "./sandbox-fixture.mjs";

let createSandboxScenario;

before(async () => {
    ({ createSandboxScenario } = await loadSandbox("scenario.ts"));
});

function cardFor(state, definitionId) {
    const card = [...cards.all(state)].find((entry) => entry.unitDefinition.id === definitionId);
    assert.ok(card);
    return card;
}

function unitFor(state, definitionId) {
    const unit = [...units.all(state)].find((entry) => entry.definition.id === definitionId);
    assert.ok(unit);
    return unit;
}

test("Spine projection maps the equipped native skill slot without ID heuristics and drains tick cues once", async () => {
    const { catalog } = await loadSandbox("operators.ts");
    const mudrock = catalog.find((operator) => operator.id === "char_311_mudrok").initial;
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", { ...mudrock, skillIndex: 1 }, "char_180_amgoat"],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const initial = runner.currentState();
    const projection = new BattleProjection(initial, scenario.resolveSpineSkillSlot, scenario.presentation);
    assert.deepEqual(
        projection.spineFrame(initial, 1).cues,
        [],
        "initial units do not replay deployment",
    );

    // The data plugin binds actual native skill IDs to the selected zero-based slots.
    for (const [id, slot] of [
        ["char_208_melan", 0],
        ["char_311_mudrok", 1],
        ["char_180_amgoat", 2],
    ]) {
        const skillId = cardFor(initial, id).unitDefinition.skill.definition.id;
        assert.equal(scenario.resolveSpineSkillSlot(id, skillId), slot);
        assert.equal(scenario.resolveSpineSkillSlot(id, `${skillId}_fake`), null);
        assert.equal(scenario.resolveSpineSkillSlot("unknown", skillId), null);
    }

    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(cardFor(initial, "char_208_melan")),
        tilePosition: deploymentTiles(initial, "char_208_melan")[0],
        direction: "LEFT",
    });
    const deployed = runner.stepOnce();
    const operator = unitFor(deployed, "char_208_melan");
    const unitKey = `unit:${operator.ref.id}`;
    projection.ingest(deployed);
    projection.ingest(deployed); // the exact same tick cannot repeat its cues
    const frame = projection.spineFrame(deployed, 1);
    assert.deepEqual(frame.cues, [{ type: "DEPLOYED", unitKey, timeSeconds: 0 }]);
    assert.equal(frame.timeSeconds, 1 / TICKS_PER_SECOND);
    assert.deepEqual(
        frame.units.find((unit) => unit.unitKey === unitKey),
        {
            unitKey,
            skillSlot: 0,
            skillId: operator.skill.definition.id,
            attackIntervalSeconds: resolveAttackPeriod(operator) / TICKS_PER_SECOND,
            moving: false,
        },
    );
    assert.equal(
        operator.skill.activation,
        null,
        "equipped skill mapping is available even while inactive",
    );
    assert.deepEqual(projection.spineFrame(deployed, 1).cues, []);

    // Standard action/skill and typed attack events retain their same-tick order.
    // The exact Content key matters (another key with the same ID is ignored).
    const next = runner.stepOnce();
    const eventTime = next.tick / TICKS_PER_SECOND;
    const startup = { host: operator.ref };
    const execution = { host: operator.ref };
    const activation = { host: operator.ref, get: () => undefined };
    const { position } = operator;
    const tick = next.tick;
    const skillId = operator.skill.definition.id;
    let events = emitContentEvent({ ...next, events: [] }, skillStartupStarted, { execution: startup });
    events = { ...events, events: [...events.events, { type: "SKILL_ACTIVATED", activation, skillId, position, tick }] };
    events = emitContentEvent(events, skillStartupEnded, { execution: startup });
    const action = { actionId: "attack", variant: null };
    events = emitContentEvent(events, attackStarted, {
        ...action,
        execution,
        target: operator.ref,
        normalAttack: true,
        beginUntilTick: null,
        timeFactor: 1,
    });
    events = emitContentEvent(events, defineContentEvent(attackStarted.id), {});
    events = { ...events, events: [...events.events,
        { type: "ACTION_RELEASED", execution, triggerIndex: 0, tick },
        { type: "ACTION_CANCELLED", execution: startup, tick },
        { type: "SKILL_ENDED", activation, skillId, position, tick, end: "FINISHED" },
        { type: "ACTION_CANCELLED", execution, tick },
    ] };
    events = units.remove(events, operator.ref, { reason: "DEATH", killer: null });
    assert.ok(projection.ingest(events).some(event => event.tone === "SKILL"));
    const cues = projection.spineFrame(deployed, 0.5).cues;
    assert.equal(cues.length, 8);
    assert.partialDeepStrictEqual(
        cues,
        [
            { type: "SKILL_STARTUP_STARTED" },
            { type: "SKILL_ACTIVATED" },
            { type: "SKILL_STARTUP_ENDED" },
            { type: "ATTACK_STARTED", ...action, normalAttack: true, hasBegin: false, timeFactor: 1 },
            { type: "ACTION_RELEASED" },
            { type: "SKILL_ENDED", end: "FINISHED" },
            { type: "ACTION_CANCELLED" },
        ].map((cue) => ({ ...cue, unitKey, timeSeconds: eventTime }))
            .concat([{ type: "REMOVED", unitKey, timeSeconds: eventTime, death: true, definitionId: operator.definition.id, position, layer: hasLayer(operator) ? resolveType(operator) : null }]),
    );
    assert.deepEqual(projection.spineFrame(deployed, 0.5).cues, []);

    projection.reset(events);
    assert.deepEqual(
        projection.spineFrame(events, 1).cues,
        [],
        "seek does not replay the selected tick's cues",
    );
});

test("Spine projection follows simulation time, catch-up movement and attack cues instead of render time", async () => {
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: ["char_208_melan"] });
    const runner = new BattleRunner(scenario.createInitialState());
    const projection = new BattleProjection(runner.currentState(), scenario.resolveSpineSkillSlot, scenario.presentation);
    const anchor = runner.currentState();
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(cardFor(anchor, "char_208_melan")),
        tilePosition: entranceTile(anchor),
        direction: "LEFT",
    });
    runner.setSpeed(2);
    const batch = runner.advanceRealTime(0.09);
    for (const state of batch.stepped) {
        projection.ingest(state);
    }
    const first = projection.spineFrame(runner.previousState(), batch.alpha);
    assert.equal(first.timeSeconds, (runner.currentState().tick + batch.alpha) / TICKS_PER_SECOND);
    assert.equal(first.cues.filter((cue) => cue.type === "DEPLOYED").length, 1);

    runner.setPaused(true);
    const frozen = runner.advanceRealTime(0.075);
    assert.equal(
        projection.spineFrame(runner.previousState(), frozen.alpha).timeSeconds,
        first.timeSeconds,
    );
    const stepped = runner.stepOnce();
    projection.ingest(stepped);
    assert.equal(
        projection.spineFrame(runner.previousState(), 1).timeSeconds,
        stepped.tick / TICKS_PER_SECOND,
    );

    let sawMovingEnemy = false;
    let sawAttack = false;
    for (let i = 0; i < 420 && !(sawMovingEnemy && sawAttack); i++) {
        const state = runner.stepOnce();
        projection.ingest(state);
        const frame = projection.spineFrame(runner.previousState(), 1);
        const enemy = [...units.all(state)].find(
            (unit) => unit.side?.value === "ENEMY",
        );
        if (
            enemy !== undefined &&
            frame.units.find((unit) => unit.unitKey === `unit:${enemy.ref.id}`)?.moving
        ) {
            sawMovingEnemy = true;
        }
        sawAttack ||= frame.cues.some((cue) => cue.type === "ATTACK_STARTED");
    }
    assert.ok(sawMovingEnemy, "a walking enemy reaches the optional projection");
    assert.ok(sawAttack, "the normal Content attack helper reaches the optional projection");
});

test("SandboxController forwards paused command steps, clears stale Spine cues on seek/fork and retains the new fork's first tick", async () => {
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_237_gravel"],
    });
    const controller = new SandboxController(scenario, () => {});
    const handlers = controller.buildInteractionHandlers();
    startPaused(controller);
    const deploy = (id) => {
        const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === id);
        assert.ok(card);
        controller.beginCardDrag(card, 0, 0, 1);
        handlers.onDrop(deploymentTiles(controller.currentState(), id)[0]);
        handlers.onDirectionConfirm("LEFT");
    };
    const animationFrame = () =>
        controller.projection.spineFrame(controller.runner.previousState(), 1);
    deploy("char_208_melan");
    const deployed = unitFor(controller.currentState(), "char_208_melan");
    const firstId = deployed.ref.id;
    const first = animationFrame();
    assert.equal(first.cues[0].type, "DEPLOYED");
    assert.equal(first.units.find((unit) => unit.unitKey === `unit:${firstId}`).skillSlot, 0);
    controller.selectUnit(`unit:${firstId}`);
    controller.retreatSelected();
    const removed = animationFrame();
    assert.deepEqual(
        removed.cues.find((cue) => cue.type === "REMOVED"),
        {
            type: "REMOVED",
            unitKey: `unit:${firstId}`,
            timeSeconds: 1 / TICKS_PER_SECOND,
            death: false,
            position: deployed.position,
            layer: hasLayer(deployed) ? resolveType(deployed) : null,
            definitionId: deployed.definition.id,
        },
    );

    controller.seek(0);
    assert.deepEqual(animationFrame().cues, []);
    deploy("char_237_gravel");
    const gravel = unitFor(controller.currentState(), "char_237_gravel");
    assert.equal(gravel.ref.id, firstId);
    const fork = animationFrame();
    assert.ok(fork.revision > removed.revision);
    assert.deepEqual(
        fork.cues.map((cue) => cue.type),
        ["DEPLOYED", "SKILL_ACTIVATED", "SKILL_ENDED"],
        "Gravel's passive skill starts and ends during its deployment tick in settlement order",
    );
    assert.deepEqual(
        fork.cues.map((cue) => cue.timeSeconds),
        [0, 0, 0],
    );
    assert.equal(fork.units.find((unit) => unit.unitKey === `unit:${firstId}`).skillSlot, 1);
    assert.deepEqual(animationFrame().cues, []);
    controller.seek(controller.runner.cursorIndex());
    assert.ok(
        animationFrame().revision > fork.revision,
        "even same-tick seek resets animation generation",
    );

    controller.reset();
    startPaused(controller);
    const restarted = animationFrame();
    deploy("char_208_melan");
    controller.reset();
    const fresh = animationFrame();
    assert.notEqual(fresh.revision, restarted.revision);
    assert.deepEqual(fresh.cues, [], "discard the unplayed deployment from the previous battle");
});
