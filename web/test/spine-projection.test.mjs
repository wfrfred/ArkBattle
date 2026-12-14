import assert from "node:assert/strict";
import path from "node:path";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { sandboxOptions, deploymentTiles, entranceTile, startPaused } from "./sandbox-fixture.mjs";
import { sandboxDataPlugin } from "../sandbox-data-plugin.mjs";
import { aueSourceResolve } from "../aue-source.mjs";
import { appendEvents, defineEvent, emitEvent, step } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { resolveAttackPeriod } from "arkbattle/core/unit/capability/action/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { attackStarted, skillStartupStarted, skillStartupEnded } from "arkbattle/content/common/actions/event.js";
import { Hooks } from "arkbattle/core/hook.js";
import { modify } from "arkbattle/core/unit/capability/skill/index.js";
import { create as createEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { battle } from "../../test/helpers/battle.js";
import { spawn } from "../../test/helpers/unit.js";
import { attribute, vitality } from "../../test/helpers/attribute.js";
import { tables } from "../../test/helpers/tables.js";

const webRoot = path.resolve(new URL("..", import.meta.url).pathname);
let server;
let SpineProjection;
let BattleRunner;
let createSandboxScenario;

before(async () => {
    server = await createServer({
        root: webRoot,
        configFile: false,
        plugins: [sandboxDataPlugin(path.resolve(webRoot, ".."))],
        resolve: aueSourceResolve(),
        ssr: { external: ["arkbattle", "three"] },
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
        logLevel: "error",
    });
    ({ SpineProjection } = await server.ssrLoadModule("/src/projection/spine.ts"));
    ({ BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts"));
    ({ createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts"));
});

after(async () => {
    await server?.close();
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
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_311_mudrok", "char_180_amgoat"],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const initial = runner.currentState();
    const projection = new SpineProjection(initial, scenario.resolveSpineSkillSlot);
    assert.deepEqual(
        projection.frame(initial, 1).cues,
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
    const frame = projection.frame(deployed, 1);
    assert.deepEqual(frame.cues, [{ type: "DEPLOYED", unitKey, timeSeconds: 0 }]);
    assert.equal(frame.timeSeconds, 1 / TICKS_PER_SECOND);
    assert.deepEqual(
        frame.units.find((unit) => unit.unitKey === unitKey),
        {
            unitKey,
            skillSlot: 0,
            attackIntervalSeconds: resolveAttackPeriod(operator) / TICKS_PER_SECOND,
            moving: false,
        },
    );
    assert.equal(
        operator.skill.activation,
        null,
        "equipped skill mapping is available even while inactive",
    );
    assert.deepEqual(projection.frame(deployed, 1).cues, []);

    // Standard action/skill and typed attack events retain their same-tick order.
    // The exact Content key matters (another key with the same ID is ignored).
    const next = runner.stepOnce();
    const eventTime = next.tick / TICKS_PER_SECOND;
    const id = operator.ref.id;
    let events = emitEvent({ ...next, events: [] }, skillStartupStarted, { sourceUnitId: id });
    events = appendEvents(events, [
        { type: "SKILL_ACTIVATED", unitId: id, tick: next.tick },
    ]);
    events = emitEvent(events, skillStartupEnded, { sourceUnitId: id });
    events = emitEvent(events, attackStarted, { sourceUnitId: id, targetUnitId: id });
    events = emitEvent(events, defineEvent(attackStarted.id), {
        sourceUnitId: id,
        targetUnitId: id,
    });
    events = appendEvents(events, [
        { type: "ACTION_RELEASED", sourceUnitId: id, tick: next.tick },
        { type: "ACTION_FINISHED", sourceUnitId: id, tick: next.tick },
        { type: "SKILL_ENDED", unitId: id, tick: next.tick },
        { type: "ACTION_CANCELLED", sourceUnitId: id, tick: next.tick },
        { type: "DAMAGE", targetUnitId: id, amount: 0, damageType: "TRUE", tick: next.tick },
        { type: "UNIT_REMOVED", unitId: id, unit: operator, reason: "DEATH", tick: next.tick },
    ]);
    projection.ingest(events);
    assert.deepEqual(
        projection.frame(deployed, 0.5).cues,
        ["SKILL_STARTUP_STARTED", "SKILL_ACTIVATED", "SKILL_STARTUP_ENDED", "ATTACK_STARTED", "SKILL_ENDED", "ACTION_CANCELLED"]
            .map((type) => ({ type, unitKey, timeSeconds: eventTime }))
            .concat([{ type: "REMOVED", unitKey, timeSeconds: eventTime, death: true }]),
    );
    assert.deepEqual(projection.frame(deployed, 0.5).cues, []);

    projection.reset(events);
    assert.deepEqual(
        projection.frame(events, 1).cues,
        [],
        "seek does not replay the selected tick's cues",
    );
});

test("a real Ignition attack activates its skill before choosing the attack animation", async () => {
    const { ActorAnimation } = await server.ssrLoadModule("/src/spine/animation.ts");
    const caster = spawn(battle(), createEyjafjalla(resolveEyjafjalla({
        elite: 1, level: 60, skillIndex: 1, skillLevel: 7, potential: 1, trust: 0, module: null,
    }, tables)), [1, 1], {
        occupancy: { tile: [1, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const target = spawn(caster.state, {
        id: "ignition-target", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
        layer: { type: "GROUND" }, vitality: vitality(10000),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
    }, [3, 1]);
    const before = modify(target.state, caster.ref, 12, true).state;
    const projection = new SpineProjection(before, () => 1);
    const after = step(before, []);
    projection.ingest(after);
    const frame = projection.frame(before, 1);
    const key = `unit:${caster.ref.id}`;
    const cues = frame.cues.filter(cue => cue.unitKey === key);
    assert.deepEqual(cues.map(cue => cue.type), ["SKILL_ACTIVATED", "ATTACK_STARTED"]);

    const played = [];
    const animation = new ActorAnimation({
        animationDuration: () => 1,
        play: clip => { played.push(clip); return true; },
    }, { idle: "Idle", attack: "Attack", skills: { "1": { loop: "Ignition", via: "attack" } } });
    animation.configure({ deployDirection: "RIGHT" }, frame.units.find(unit => unit.unitKey === key));
    animation.reset(false);
    for (const cue of cues) animation.cue(cue);
    assert.equal(played.at(-1), "Ignition");
});

test("Spine projection follows simulation time, catch-up movement and attack cues instead of render time", async () => {
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: ["char_208_melan"] });
    const runner = new BattleRunner(scenario.createInitialState());
    const projection = new SpineProjection(runner.currentState(), scenario.resolveSpineSkillSlot);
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
    const first = projection.frame(runner.previousState(), batch.alpha);
    assert.equal(first.timeSeconds, (runner.currentState().tick + batch.alpha) / TICKS_PER_SECOND);
    assert.equal(first.cues.filter((cue) => cue.type === "DEPLOYED").length, 1);

    runner.setPaused(true);
    const frozen = runner.advanceRealTime(0.075);
    assert.equal(
        projection.frame(runner.previousState(), frozen.alpha).timeSeconds,
        first.timeSeconds,
    );
    const stepped = runner.stepOnce();
    projection.ingest(stepped);
    assert.equal(
        projection.frame(runner.previousState(), 1).timeSeconds,
        stepped.tick / TICKS_PER_SECOND,
    );

    let sawMovingEnemy = false;
    let sawAttack = false;
    for (let i = 0; i < 420 && !(sawMovingEnemy && sawAttack); i++) {
        const state = runner.stepOnce();
        projection.ingest(state);
        const frame = projection.frame(runner.previousState(), 1);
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
    assert.ok(sawMovingEnemy, "actual consecutive positions drive the move flag");
    assert.ok(sawAttack, "the normal Content attack helper reaches the optional projection");
});

test("SandboxController forwards paused command steps, clears stale Spine cues on seek/fork and retains the new fork's first tick", async () => {
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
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
        controller.spineProjection.frame(controller.runner.previousState(), 1);
    deploy("char_208_melan");
    const firstId = unitFor(controller.currentState(), "char_208_melan").ref.id;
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
});
