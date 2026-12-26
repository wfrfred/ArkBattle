import assert from "node:assert/strict";
import { before, test } from "node:test";
import { BoardPresentation } from "arkbattle-web";
import { BattleRunner, BattleProjection } from "arkbattle-web/integration";
import { defineContentEvent, emitContentEvent } from "arkbattle/core/battle/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { attackStarted, skillStartupStarted, skillStartupEnded } from "arkbattle/content/common/actions/event.js";
import { player, sandboxOptions, deploymentTiles, entranceTile, startPaused, loadSandbox } from "./sandbox-fixture.mjs";

let createSandboxScenario;

before(async () => {
    ({ createSandboxScenario } = await loadSandbox("scenario.ts"));
});

function cardFor(state, definitionId) {
    const card = cards.all(state, player(state)).find((entry) => entry.unitDefinition.id === definitionId);
    assert.ok(card);
    return card;
}

function unitFor(scene, definitionId) {
    const unit = scene.units.find((entry) => entry.definitionId === definitionId);
    assert.ok(unit, `missing ${definitionId} at tick ${scene.tick}`);
    return unit;
}

const melantha = "char_208_melan";
const gravel = "char_237_gravel";

function resolveAnimation(_id, direction, slot) {
    const deploy = `deploy-${direction}-${slot}`;
    const clips = Object.fromEntries(
        ["idle", "move", "attack", "die", deploy].map((name) => [
            name, { name, loop: name === "idle" || name === "move", speed: 1 },
        ]),
    );
    return {
        binding: {
            clips,
            poses: { modes: { Default: { idle: "idle", move: "move", die: "die" } } },
            animations: { deploy, modes: { Default: { attack: { body: "attack" } } } },
            transitions: {},
        },
        duration: () => 1,
    };
}

function project(initial, scenario) {
    const presentation = new BoardPresentation();
    const projection = new BattleProjection(initial, presentation, {
        content: scenario.presentation,
        resolveLabel: scenario.resolveLabel,
        resolveSkillSlot: scenario.resolveSkillSlot,
        resolveAnimation,
    });
    return { presentation, projection };
}

function deploy(runner, tilePosition) {
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(cardFor(runner.currentState(), melantha)),
        tilePosition,
        direction: "LEFT",
    });
}

test("recruitment and new placements land once per piece, including separate copies of a summon", async t => {
    const { Landings } = await loadSandbox("board/landings.ts");
    const { placementKey } = await loadSandbox("formation.ts");
    let now = 0;
    t.mock.method(performance, "now", () => now);
    const landings = new Landings();
    const roberta = "char_484_robrta";
    const squad = [{ id: roberta }];
    landings.sync(squad, [], resolveAnimation);
    assert.equal(landings.sample(roberta, now).name, "deploy-null-null");
    now = 500;
    const expanded = [...squad, { id: gravel }];
    landings.sync(expanded, [], resolveAnimation);
    assert.equal(landings.sample(roberta, now).localSeconds, 0.5);

    now = 1500;
    const owner = { id: roberta, tile: [1, 1], direction: "UP" };
    const first = { id: "token_10018_robrta_mach", tile: [1, 2], direction: "UP" };
    const second = { ...first, tile: [2, 2] };
    landings.sync(expanded, [owner, first], resolveAnimation);
    assert.equal(landings.sample(gravel, now), undefined);
    now = 2700;
    landings.sync(expanded, [owner, { ...first, direction: "RIGHT" }, second], resolveAnimation);
    assert.equal(landings.sample(placementKey(first), now), undefined);
    assert.equal(landings.sample(placementKey(second), now).name, "deploy-UP-null");
});

test("deployment samples the equipped slot from tick zero and seek restores the settled pose", async () => {
    const { catalog } = await loadSandbox("operators.ts");
    const mudrock = catalog.find((operator) => operator.id === "char_311_mudrok").initial;
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: [melantha, { ...mudrock, skillIndex: 1 }, "char_180_amgoat"],
    });
    const initial = scenario.createInitialState();
    const runner = new BattleRunner(initial);
    const { presentation, projection } = project(initial, scenario);
    assert.equal(presentation.frame(1).timeSeconds, 0);

    for (const [id, slot] of [[melantha, 0], ["char_311_mudrok", 1], ["char_180_amgoat", 2]]) {
        const skillId = cardFor(initial, id).unitDefinition.skill.definition.id;
        assert.equal(scenario.resolveSkillSlot(id, skillId), slot);
        assert.equal(scenario.resolveSkillSlot(id, `${skillId}_fake`), null);
        assert.equal(scenario.resolveSkillSlot("unknown", skillId), null);
    }

    deploy(runner, deploymentTiles(initial, melantha)[0]);
    const deployed = runner.stepOnce();
    projection.ingest(deployed);
    projection.ingest(deployed);
    for (const alpha of [0, 0.5, 1]) {
        const frame = presentation.frame(alpha);
        assert.equal(frame.timeSeconds, alpha / TICKS_PER_SECOND);
        const unit = unitFor(frame, melantha);
        assert.equal(unit.skill.activation, null);
        assert.equal(unit.label, scenario.resolveLabel(melantha));
        assert.deepEqual(unit.clip, {
            name: "deploy-LEFT-0", loop: false, localSeconds: frame.timeSeconds,
        });
    }

    projection.reset(deployed);
    const restored = presentation.frame(0);
    assert.equal(restored.timeSeconds, 1 / TICKS_PER_SECOND);
    assert.equal(unitFor(restored, melantha).clip.name, "idle");
    assert.deepEqual(restored.bursts, []);

    const operator = units.all(deployed).find((entry) => entry.definition.id === melantha);
    const impostor = defineContentEvent(attackStarted.id);
    const unknown = emitContentEvent({ ...deployed, events: [] }, impostor, {});
    const idle = { ...unknown, tick: unknown.tick + 1 };
    projection.ingest(idle);
    assert.equal(unitFor(presentation.frame(1), melantha).clip.name, "idle");

    const removed = units.remove({ ...idle, events: [] }, operator.ref, { reason: "DEATH", killer: null });
    const settled = { ...removed, tick: removed.tick + 1 };
    projection.ingest(settled);
    const death = presentation.frame(0.5);
    assert.equal(death.units.some((unit) => unit.definitionId === melantha), false);
    const departure = death.departures.find((unit) => unit.definitionId === melantha);
    assert.deepEqual(departure.position, operator.position);
    assert.equal(departure.clip.name, "die");
    assert.ok(Math.abs(departure.clip.localSeconds - 0.5 / TICKS_PER_SECOND) < 1e-10);
    projection.reset(settled);
    assert.deepEqual(presentation.frame(1).departures, []);
});

test("a same-tick attack uses the active skill and survives cancellation of the earlier startup", async () => {
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [melantha] });
    const initial = scenario.createInitialState();
    const runner = new BattleRunner(initial);
    deploy(runner, deploymentTiles(initial, melantha)[0]);
    const deployed = runner.stepOnce();
    const operator = units.all(deployed).find((entry) => entry.definition.id === melantha);
    const { ref: host, position } = operator;
    const skillId = operator.skill.definition.id;
    const model = resolveAnimation(melantha, "LEFT", 0);
    model.binding.clips.opening = { name: "opening", speed: 1, loop: false };
    model.binding.clips.strike = { name: "strike", speed: 1, loop: false };
    model.binding.animations.skills = { [skillId]: { begin: "opening", attack: { body: "strike" } } };
    const presentation = new BoardPresentation();
    const projection = new BattleProjection(deployed, presentation, { resolveAnimation: () => model });

    const startup = { host };
    const execution = { host };
    const activation = { host, get: () => undefined };
    const tick = deployed.tick;
    let current = emitContentEvent({ ...deployed, events: [] }, skillStartupStarted, { execution: startup });
    current = { ...current, events: [...current.events, { type: "SKILL_ACTIVATED", activation, skillId, position, tick }] };
    current = emitContentEvent(current, skillStartupEnded, { execution: startup });
    current = emitContentEvent(current, attackStarted, {
        execution, actionId: "attack", variant: null, target: host,
        normalAttack: true, beginUntilTick: null, timeFactor: 1,
    });
    const released = { ...current, tick: tick + 1, events: [
        ...current.events,
        { type: "ACTION_RELEASED", execution, triggerIndex: 0, tick },
        { type: "ACTION_CANCELLED", execution: startup, tick },
        { type: "SKILL_ENDED", activation, skillId, position, tick, end: "FINISHED" },
    ] };
    projection.ingest(released);
    projection.ingest(released);
    const scene = presentation.frame(0.5);
    const unit = unitFor(scene, melantha);
    assert.equal(unit.clip.name, "strike");
    assert.ok(Math.abs(unit.clip.localSeconds - 0.5 / TICKS_PER_SECOND) < 1e-10);
    assert.ok(unit.attackPulse > 0);
    assert.deepEqual(scene.floatingEvents.map((item) => item.tone), ["SKILL"]);

    projection.ingest({ ...released, tick: tick + 2, events: [
        { type: "ACTION_CANCELLED", execution, tick: tick + 1 },
    ] });
    assert.equal(unitFor(presentation.frame(1), melantha).clip.name, "idle");
});

test("catch-up and continuous playback agree on simulation time, movement, attacks and hits", async () => {
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [melantha] });
    const initial = scenario.createInitialState();
    const runner = new BattleRunner(initial);
    const batch = project(initial, scenario);
    const continuous = project(initial, scenario);
    deploy(runner, entranceTile(initial));
    runner.setSpeed(2);

    let walking = false;
    let attacking = false;
    let hit = false;
    for (let i = 0; i < 90 && !(walking && attacking && hit); i++) {
        const { stepped, alpha } = runner.advanceRealTime(0.09);
        assert.ok(stepped.length > 1);
        const bursts = [];
        let expected;
        for (const state of stepped) {
            batch.projection.ingest(state);
            continuous.projection.ingest(state);
            expected = continuous.presentation.frame(state === stepped.at(-1) ? alpha : 1);
            bursts.push(...expected.bursts);
            continuous.presentation.acknowledge(expected);
        }
        const scene = batch.presentation.frame(alpha);
        const seconds = (runner.previousState().tick + alpha) / TICKS_PER_SECOND;
        assert.ok(Math.abs(scene.timeSeconds - seconds) < 1e-10);
        assert.deepEqual(scene.units, expected.units);
        assert.deepEqual(scene.floatingEvents, expected.floatingEvents);
        assert.deepEqual(scene.bursts, bursts);
        walking ||= scene.units.some((unit) => unit.side === "ENEMY" && unit.clip?.name === "move");
        attacking ||= scene.units.some((unit) => unit.clip?.name === "attack");
        hit ||= scene.bursts.some((burst) => burst.source === "hits");
        batch.presentation.acknowledge(scene);

        runner.setPaused(true);
        const frozen = batch.presentation.frame(runner.advanceRealTime(0.075).alpha);
        assert.equal(frozen.timeSeconds, scene.timeSeconds);
        assert.deepEqual(frozen.units, scene.units);
        assert.deepEqual(frozen.floatingEvents, scene.floatingEvents);
        assert.deepEqual(frozen.bursts, []);
        runner.setPaused(false);
    }
    assert.ok(walking, "a walking enemy displays its movement clip");
    assert.ok(attacking, "a normal attack displays its strike");
    assert.ok(hit, "a hit between frames reaches the scene");

    runner.setPaused(true);
    const step = runner.stepOnce();
    batch.projection.ingest(step);
    const settled = batch.presentation.frame(runner.advanceRealTime(0).alpha);
    assert.equal(settled.timeSeconds, step.tick / TICKS_PER_SECOND);
});

test("paused commands, same-tick seeks and forks use the current renderer and keep the first branch step", async () => {
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [melantha, gravel] });
    const controller = new SandboxController(scenario, () => {});
    const handlers = controller.buildInteractionHandlers();
    const frame = () => controller.presentation.frame(1);
    const place = (id) => {
        const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === id);
        assert.ok(card);
        controller.beginCardDrag(card, 0, 0, 1);
        handlers.onDrop(deploymentTiles(controller.currentState(), id)[0]);
        handlers.onDirectionConfirm("LEFT");
    };
    controller.renderers = { unitRenderer: { resolveAnimation, preload: async () => {} } };
    startPaused(controller);
    place(melantha);
    const first = frame();
    const deployed = unitFor(first, melantha);
    assert.equal(deployed.clip.name, "deploy-LEFT-0");
    assert.equal(deployed.clip.localSeconds, 1 / TICKS_PER_SECOND);
    controller.selectUnit(deployed.key);
    controller.retreatSelected();
    const removed = frame();
    assert.equal(removed.timeSeconds, 2 / TICKS_PER_SECOND);
    assert.equal(removed.units.some((unit) => unit.key === deployed.key), false);
    assert.deepEqual(removed.departures, []);

    controller.seek(0);
    const origin = frame();
    assert.notEqual(origin.revision, removed.revision);
    assert.deepEqual(origin.floatingEvents, []);
    place(gravel);
    const fork = frame();
    assert.notEqual(fork.revision, origin.revision);
    const replacement = unitFor(fork, gravel);
    assert.equal(replacement.key, deployed.key);
    assert.equal(replacement.clip.name, "deploy-LEFT-1");
    assert.equal(replacement.clip.localSeconds, 1 / TICKS_PER_SECOND);
    assert.equal(fork.floatingEvents.filter((item) => item.tone === "SKILL").length, 1);
    assert.deepEqual(frame().floatingEvents, fork.floatingEvents);

    controller.seek(controller.runner.cursorIndex());
    const restored = frame();
    assert.notEqual(restored.revision, fork.revision);
    assert.equal(unitFor(restored, gravel).clip.name, "idle");
    assert.deepEqual(restored.floatingEvents, []);

    controller.renderers = {};
    controller.reset();
    startPaused(controller);
    place(melantha);
    assert.equal(unitFor(frame(), melantha).clip, undefined);
    controller.reset();
    const fresh = frame();
    assert.notEqual(fresh.revision, restored.revision);
    assert.equal(fresh.timeSeconds, 0);
    assert.deepEqual(fresh.floatingEvents, []);
    assert.equal(fresh.units.some((unit) => unit.key === deployed.key), false);
});

test("a previous scenario's late animation cannot bind to a reused unit key", async () => {
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, mapId: "m03", squad: [melantha] });
    const controller = new SandboxController(scenario, () => {});
    const support = controller.presentation.snapshot.units.find((unit) => unit.occupancySlot === "SUPPORT");
    assert.ok(support);
    const pending = Promise.withResolvers();
    let lookups = 0;
    controller.renderers = {
        unitRenderer: {
            resolveAnimation(id) {
                if (id === support.definitionId) {
                    lookups++;
                    return pending.promise;
                }
            },
        },
    };
    controller.seek(0);
    assert.ok(lookups > 0);
    controller.renderers = {};
    controller.reset({ ...scenario });
    pending.resolve(resolveAnimation(support.definitionId, support.deployDirection, null));
    await pending.promise;
    const frame = controller.presentation.frame(1);
    assert.equal(frame.units.find((unit) => unit.key === support.key).clip, undefined);
});
