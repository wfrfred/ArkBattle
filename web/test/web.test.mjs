import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";
import { sandboxDataPlugin } from "../sandbox-data-plugin.mjs";
import { aueSourceResolve } from "../aue-source.mjs";

const webRoot = path.resolve(new URL("..", import.meta.url).pathname);
const repoRoot = path.resolve(webRoot, "..");
let server;

before(async () => {
    server = await createServer({
        root: webRoot,
        configFile: false,
        plugins: [sandboxDataPlugin(repoRoot)],
        resolve: aueSourceResolve(),
        ssr: {
            external: ["arkbattle", "three"],
        },
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
        logLevel: "error",
    });
});

after(async () => {
    await server?.close();
});

test("BattleRunner replays uncommanded history, forks on every new command, accepts tick-boundary SP, and avoids pause-resume jump", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { BattleRunner } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { selectUiSnapshot } = await server.ssrLoadModule("/src/sandbox/selectors.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());

    // Deploy Melantha first (-13 DP, leaving 23 DP at T1..T5), then advance at 2x speed.
    const melanthaCard = [...cards.all(runner.currentState())].find(
        (c) => c.unitDefinition.id === "char_208_melan",
    );
    assert.ok(melanthaCard !== undefined);
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(melanthaCard),
        tilePosition: [6, 4],
        direction: "LEFT",
    });
    runner.setSpeed(2);

    // 0.09s at 2x speed = 0.18s simulated = 5 full ticks at 30 Hz.
    const batch = runner.advanceRealTime(0.09);
    assert.equal(batch.stepped.length, 5);
    assert.deepEqual(
        batch.stepped.map((s) => s.tick),
        [1, 2, 3, 4, 5],
    );
    assert.equal(runner.currentState().tick, 5);

    // Pause and resume must not jump alpha backward.
    // Remaining accumulator is 0.18 - 5/30 = 0.01333s; +0.005s at 2x adds 0.01s -> 0.02333s (alpha ~0.7).
    const midTick = runner.advanceRealTime(0.005);
    assert.equal(midTick.stepped.length, 0);
    assert.ok(midTick.alpha > 0.5 && midTick.alpha < 1);
    runner.setPaused(true);
    const pausedBatch = runner.advanceRealTime(0.05);
    assert.equal(pausedBatch.alpha, midTick.alpha);
    runner.setPaused(false);
    const resumedBatch = runner.advanceRealTime(0.002);
    assert.equal(resumedBatch.stepped.length, 0);
    assert.ok(resumedBatch.alpha > midTick.alpha, "resuming from pause must not jump backward");

    // Advance enough ticks to accumulate history while Melantha still lacks SP (initial 0/30 or 18/28).
    for (let i = 0; i < 60; i++) {
        runner.stepOnce();
    }
    const historyBeforeSeek = runner.historyLength();
    const revBeforeSeek = runner.timelineRevision();
    runner.seek(2);
    assert.equal(runner.currentState().tick, 2);
    assert.equal(runner.isPaused(), true);
    assert.equal(runner.timelineRevision(), revBeforeSeek + 1);

    // Replay the stored objects without re-simulating or changing history.
    const revAfterSeek = runner.timelineRevision();
    assert.equal(runner.stepOnce(), batch.stepped[2]);
    assert.equal(runner.historyLength(), historyBeforeSeek);
    assert.equal(runner.timelineRevision(), revAfterSeek);
    assert.equal(runner.seek(2), batch.stepped[1]);

    // Mudrock costs 36 DP while T2 only has ~23 DP. The new intent forks even though Core rejects it.
    const mudrockCard = [...cards.all(runner.currentState())].find(
        (c) => c.unitDefinition.id === "char_311_mudrok",
    );
    assert.ok(mudrockCard !== undefined);
    const revBeforeDeploy = runner.timelineRevision();
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(mudrockCard),
        tilePosition: [4, 2],
        direction: "RIGHT",
    });
    const rejectedDeploy = runner.stepOnce();
    assert.notEqual(rejectedDeploy, batch.stepped[2]);
    assert.equal(rejectedDeploy.tick, 3);
    assert.equal([...units.all(rejectedDeploy)].some((u) => u.definition.id === "char_311_mudrok"), false);
    assert.equal(runner.historyLength(), 4);
    assert.equal(runner.timelineRevision(), revBeforeDeploy + 1);

    // Record a new future; insufficient-SP skill activation also forks when we return to this tick.
    const oldAfterDeploy = runner.stepOnce();
    runner.stepOnce();
    assert.equal(runner.seek(3), rejectedDeploy);
    const melanthaUnit = [...units.all(runner.currentState())].find(
        (u) => u.definition.id === "char_208_melan",
    );
    assert.ok(melanthaUnit !== undefined);
    const canActivateNow = () => selectUiSnapshot(
        runner, scenario, `unit:${melanthaUnit.ref.id}`, null, null,
    ).selectedUnit?.skill?.canActivate;
    assert.equal(canActivateNow(), false);
    const revBeforeSkill = runner.timelineRevision();
    runner.enqueue({
        type: "SKILL",
        ref: units.ref(melanthaUnit),
        operation: "ACTIVATE",
    });
    const rejectedSkill = runner.stepOnce();
    assert.notEqual(rejectedSkill, oldAfterDeploy);
    assert.equal(rejectedSkill.tick, 4);
    assert.equal(melanthaUnit.ref.get(rejectedSkill).skill.activation, null);
    assert.equal(runner.historyLength(), 5);
    assert.equal(runner.timelineRevision(), revBeforeSkill + 1);

    // Advance until Melantha is 1 tick away from full SP (integer SP = req - 1, timer remainingTicks = 1),
    // record extra future ticks, scrub back to that boundary tick, enqueue SKILL(ACTIVATE), and confirm
    // tick-boundary SP recovery activates the skill and forks history.
    while (runner.cursorIndex() < runner.historyLength() - 1) {
        runner.stepOnce();
    }
    let foundBoundary = false;
    for (let guard = 0; guard < 2000; guard++) {
        const m = [...units.all(runner.currentState())].find(
            (u) => u.definition.id === "char_208_melan",
        );
        const req = m.skill.definition.activation.requirement;
        if (m.skill.sp.value === req - 1 && m.skill.sp.recovery?.remainingTicks === 1) {
            foundBoundary = true;
            break;
        }
        runner.stepOnce();
    }
    assert.ok(foundBoundary, "expected to reach 1 tick before Melantha SP reaches requirement");
    const boundaryCursor = runner.cursorIndex();
    for (let i = 0; i < 10; i++) {
        runner.stepOnce();
    }
    const beforeForkLength = runner.historyLength();
    runner.seek(boundaryCursor + 1);
    assert.equal(canActivateNow(), true, "current-state UI eligibility follows Core after SP recovery");
    runner.seek(boundaryCursor);
    const revAtBoundary = runner.timelineRevision();
    const boundaryMelantha = [...units.all(runner.currentState())].find(
        (u) => u.definition.id === "char_208_melan",
    );
    assert.ok(boundaryMelantha.skill.sp.value < boundaryMelantha.skill.definition.activation.requirement);
    assert.equal(canActivateNow(), false, "eligibility must not predict the next Tick's SP recovery");
    runner.enqueue({
        type: "SKILL",
        ref: units.ref(boundaryMelantha),
        operation: "ACTIVATE",
    });
    const forked = runner.stepOnce();
    const afterMelantha = [...units.all(forked)].find((u) => u.definition.id === "char_208_melan");
    assert.ok(afterMelantha.skill.activation !== null, "tick-boundary SP recovery must allow skill activation");
    assert.equal(canActivateNow(), false, "an occupied activation slot is not available");
    assert.equal(runner.historyLength(), boundaryCursor + 2);
    assert.ok(runner.historyLength() < beforeForkLength);
    assert.equal(runner.timelineRevision(), revAtBoundary + 1);
});

test("projection preserves deployDirection/horizontalFacing, emits neutral '0' for zero damage, and handles real combat", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { defineEvent, emitEvent } = await import("arkbattle/core/battle/index.js");
    const { attackStarted } = await import("arkbattle/content/common/actions/event.js");
    const { BattleRunner, projectBattleSnapshot, extractSceneEvents } = await import(
        "arkbattle-web/integration"
    );
    const { BoardPresentation, EMPTY_OVERLAY } = await import("arkbattle-web");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const presentation = new BoardPresentation();

    const initial = runner.currentState();
    const [melanthaCard] = [...cards.all(initial)];
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(melanthaCard),
        tilePosition: [6, 4],
        direction: "LEFT",
    });

    let fatalDamageFloats = 0;
    for (let i = 0; i < 240; i++) {
        const next = runner.stepOnce();
        const events = extractSceneEvents(next);
        const removedIds = new Set(
            next.events.filter((e) => e.type === "UNIT_REMOVED").map((e) => e.unitId),
        );
        const hadFatalDamage = next.events.some(
            (e) => e.type === "DAMAGE" && removedIds.has(e.targetUnitId),
        );
        if (hadFatalDamage) {
            const hasFloat = events.some((e) => e.type === "FLOATING_TEXT");
            assert.equal(hasFloat, true, "fatal damage must emit a floating text event");
            fatalDamageFloats += 1;
        }
        presentation.ingestEvents(events);
        presentation.advance(1 / 30);
    }

    assert.ok(fatalDamageFloats > 0, "expected at least one lethal hit with floating text");

    // Zero damage (e.g. MISS or BLOCKED) must emit neutral "0", never assuming "BLOCKED".
    const curr = runner.currentState();
    const melantha = [...(await import("arkbattle/core/unit/index.js")).all(curr)].find(
        (u) => u.definition.id === "char_208_melan",
    );
    const zeroEventState = {
        ...curr,
        events: [
            {
                type: "DAMAGE",
                targetUnitId: melantha.ref.id,
                damageType: "PHYSICAL",
                amount: 0,
                tick: curr.tick,
            },
        ],
    };
    const zeroEvents = extractSceneEvents(zeroEventState);
    const zeroFloat = zeroEvents.find((e) => e.type === "FLOATING_TEXT");
    assert.equal(zeroFloat?.text, "0");
    assert.deepEqual(zeroEvents.find((e) => e.type === "UNIT_HIT"), {
        type: "UNIT_HIT",
        unitKey: `unit:${melantha.ref.id}`,
    });

    // Tactical rendering does not consume attack-start or unknown Content cues yet.
    const attackingState = emitEvent(zeroEventState, attackStarted, {
        sourceUnitId: melantha.ref.id,
        targetUnitId: melantha.ref.id,
    });
    const withUnknownContent = emitEvent(attackingState, defineEvent("test/unknown-cue"), {});
    assert.deepEqual(extractSceneEvents(withUnknownContent), extractSceneEvents(zeroEventState));

    const prevSnap = projectBattleSnapshot(runner.previousState(), scenario.resolveLabel);
    const currSnap = projectBattleSnapshot(runner.currentState(), scenario.resolveLabel);
    const melanthaView = currSnap.units.find((u) => u.definitionId === "char_208_melan");
    assert.ok(melanthaView !== undefined);
    assert.equal(melanthaView.deployDirection, "LEFT");
    assert.equal(melanthaView.visualKind, "OPERATOR");
    assert.equal(melanthaView.occupancySlot, "OCCUPANT");
    assert.ok(melanthaView.horizontalFacing === "LEFT" || melanthaView.horizontalFacing === "RIGHT");

    const scene = presentation.composeScene(prevSnap, currSnap, 0.5, EMPTY_OVERLAY);
    assert.equal(scene.tick, runner.currentState().tick);
    assert.equal(scene.alpha, 0.5);

    presentation.reset();
    const afterReset = presentation.composeScene(currSnap, currSnap, 1, EMPTY_OVERLAY);
    assert.equal(afterReset.floatingEvents.length, 0);
});

test("projection reports elemental recovery independently of the root effect, and selected-unit detail reflects dynamic block volume", async () => {
    const blocking = await import("arkbattle/core/battle/blocking/index.js");
    const blockable = await import("arkbattle/core/unit/capability/blocking/blockable/index.js");
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const epDamage = await import("arkbattle/core/battle/resource/ep/damage/index.js");
    const elemental = await import("arkbattle/core/unit/capability/elemental/index.js");
    const effects = await import("arkbattle/core/effect/index.js");
    const presence = await import("arkbattle/core/unit/capability/presence/index.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { BattleRunner, projectBattleSnapshot, unitKeyForId } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { selectUiSnapshot } = await server.ssrLoadModule("/src/sandbox/selectors.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());

    for (let i = 0; i < 420; i++) {
        runner.stepOnce();
    }

    let state = runner.currentState();
    const melanthaCard = [...cards.all(state)].find((c) => c.unitDefinition.id === "char_208_melan");
    const mudrockCard = [...cards.all(state)].find((c) => c.unitDefinition.id === "char_311_mudrok");
    assert.ok(melanthaCard && mudrockCard);

    state = cards.deploy(state, {
        card: cards.ref(melanthaCard),
        tilePosition: [6, 4],
        direction: "LEFT",
        quote: null,
        restrictions: [],
    }).state;
    state = cards.deploy(state, {
        card: cards.ref(mudrockCard),
        tilePosition: [4, 2],
        direction: "RIGHT",
        quote: null,
        restrictions: [],
    }).state;

    const melanthaUnit = [...units.all(state)].find((u) => u.definition.id === "char_208_melan");
    const mudrockUnit = [...units.all(state)].find((u) => u.definition.id === "char_311_mudrok");
    const houndUnit = [...units.all(state)].find((u) => u.definition.id === "enemy_1000_gopro");
    assert.ok(melanthaUnit && mudrockUnit && houndUnit);

    const melantha = units.ref(melanthaUnit);
    const projectMelantha = () => projectBattleSnapshot(state, scenario.resolveLabel).units.find(
        (unit) => unit.definitionId === "char_208_melan",
    );
    const applyEp = (type, power) => {
        const request = {
            source: null,
            target: melantha,
            attackType: "NONE",
            applyWay: "NONE",
            nature: "DAMAGE",
            parameters: { type, power },
        };
        const applied = epDamage.applyDamage(request, epDamage.calculateDamage(state, request, null), null);
        state = applied.state;
        return applied.value.application.burst;
    };
    assert.equal(projectMelantha().ep, null, "full EP has no gauge");
    applyEp("NEURAL", 100);
    applyEp("BURN", 200);
    const injured = melantha.get(state);
    assert.deepEqual(projectMelantha().ep, {
        phase: "INJURY", type: "BURN", current: injured.elemental.ep.BURN,
        max: elemental.resolveMaxEp(state, injured),
    });
    const burst = applyEp("BURN", 1000);

    state = units.update(state, units.ref(houndUnit), presence.appear([4, 2]));
    state = blocking.acquire(state, units.ref(mudrockUnit), units.ref(houndUnit));
    state = units.update(
        state,
        units.ref(houndUnit),
        blockable.setVolumeContribution({
            id: "test/heavy",
            group: null,
            value: 1,
        }),
    );

    const snapshot = projectBattleSnapshot(state, scenario.resolveLabel);
    const melanthaSnap = snapshot.units.find((u) => u.definitionId === "char_208_melan");
    const recovery = elemental.getRecovery(melantha.get(state));
    assert.ok(recovery);
    const expectedRecovery = {
        phase: "BURST", type: "BURN", remaining: recovery.durationTicks - recovery.elapsedTicks,
        duration: recovery.durationTicks,
    };
    assert.deepEqual(melanthaSnap?.ep, expectedRecovery);
    assert.ok(burst.get(state));
    state = effects.remove(state, burst);
    assert.equal(burst.get(state), undefined);
    assert.deepEqual(projectMelantha()?.ep, expectedRecovery);
    state = elemental.advance(state, melantha);
    assert.deepEqual(projectMelantha()?.ep, { ...expectedRecovery, remaining: expectedRecovery.remaining - 1 });
    state = elemental.reduceDuration(state, melantha, recovery.durationTicks);
    assert.equal(projectMelantha()?.ep, null);
    const selected = selectUiSnapshot(
        new BattleRunner(state), scenario, unitKeyForId(mudrockUnit.ref.id), null, null,
    ).selectedUnit;
    assert.equal(selected?.blockCurrent, 2);
});

test("projection derives visual roles from independent profession and rank, not side", async () => {
    const { Hooks } = await import("arkbattle/core/hook.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const scenario = createSandboxScenario({ squadSeed: 1 });
    let state = scenario.createInitialState();
    const cases = [
        [{ side: { value: "ALLY" }, rank: { value: "BOSS" } }, "ALLY", "ENEMY", null, "BOSS"],
        [{ side: { value: "ENEMY" }, profession: { base: "TOKEN", sub: null, extra: [] } }, "ENEMY", "SUMMON", null, null],
        [{ side: { value: "ENEMY" }, profession: { base: "TRAP", sub: null, extra: [] } }, "ENEMY", "DEVICE", null, null],
        [{ side: { value: "NEUTRAL" }, profession: { base: "GUARD", sub: "LORD", extra: [] } }, "NEUTRAL", "OPERATOR", "GUARD", null],
        [{ side: { value: "ENEMY" } }, "ENEMY", "OTHER", null, null],
    ];
    for (const [definition, side, role, profession, rank] of cases) {
        const initialized = units.initialize(state, {
            definition: { id: `visual/${role}`, hooks: Hooks.empty(), ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, initialized.value);
        const projected = projectBattleSnapshot(state, scenario.resolveLabel).units.find(unit => unit.id === initialized.value.ref.id);
        assert.deepEqual([projected.side, projected.role, projected.profession, projected.rank], [side, role, profession, rank]);
    }
});

test("projection reports real SP, activation eligibility, and live skill durations", async () => {
    const { step } = await import("arkbattle/core/battle/index.js");
    const { Hooks } = await import("arkbattle/core/hook.js");
    const units = await import("arkbattle/core/unit/index.js");
    const skills = await import("arkbattle/core/unit/capability/skill/index.js");
    const { BattleRunner, projectBattleSnapshot, unitKeyForId } = await import("arkbattle-web/integration");
    const { selectUiSnapshot } = await server.ssrLoadModule("/src/sandbox/selectors.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const scenario = createSandboxScenario({ squadSeed: 1 });
    let state = scenario.createInitialState();
    const attribute = (value) => ({ default: value, min: 0, max: null });
    const spawn = (id, definition) => {
        const initialized = units.initialize(state, {
            definition: { id, hooks: Hooks.empty(), ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, initialized.value);
        return units.ref(initialized.value);
    };
    const skillDefinition = (id, duration, options = {}) => ({
        definition: {
            id, sp: null, initialize: (battle) => ({ state: battle, value: {} }),
            ...options,
            activation: {
                trigger: "MANUAL", requirement: 0, cost: 0, ignoreRestrictions: [],
                initialize: () => ({ state: {}, duration }),
                ...options.activation,
            },
        },
    });
    const noSkill = spawn("hud/boss", {
        side: { value: "ENEMY" }, rank: { value: "BOSS" }, tags: { groups: [], filters: [] },
    });
    const time = spawn("hud/time", { skill: skillDefinition("hud/time-skill", { type: "TIME", durationTicks: 60 }, {
        sp: { initial: 10, capacity: 10, recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        initialize: (battle) => ({ state: battle, value: { eligible: false } }),
        activation: { requirement: 8, cost: 5, accepts: (_battle, _host, self) => self.state.eligible },
    }) });
    const passive = spawn("hud/passive", { skill: skillDefinition("hud/passive-skill", { type: "INFINITE" }, {
        activation: { trigger: "PASSIVE" },
    }) });
    const ammo = spawn("hud/ammo", { skill: skillDefinition("hud/ammo-skill", { type: "AMMO", amount: 4 }) });
    const read = (ref) => projectBattleSnapshot(state, scenario.resolveLabel).units.find((unit) => unit.id === ref.id);
    assert.equal(read(noSkill).skill, null);
    assert.equal(read(noSkill).rank, "BOSS");
    assert.equal(read(time).rank, null);
    assert.deepEqual(read(time).skill, {
        sp: { current: 10, max: 10, requirement: 8, cost: 5 },
        activation: null, canActivate: false, trigger: "MANUAL",
    });
    assert.deepEqual(read(passive).skill, {
        sp: null, activation: { type: "INFINITE" }, canActivate: false, trigger: "PASSIVE",
    });
    assert.deepEqual(read(ammo).skill, {
        sp: null, activation: null, canActivate: true, trigger: "MANUAL",
    });

    for (const trigger of ["AUTO", "CONTENT"]) {
        const source = spawn(`hud/${trigger}`, { skill: skillDefinition(`hud/${trigger}-skill`, { type: "INFINITE" }, {
            activation: { trigger },
        }) });
        assert.deepEqual(read(source).skill, { sp: null, activation: null, canActivate: true, trigger: "AUTO" });
        const runner = new BattleRunner(state);
        const selected = selectUiSnapshot(runner, scenario, unitKeyForId(source.id), null, null);
        assert.equal(selected.selectedUnit.skill.trigger, "AUTO");
        assert.equal(selected.selectedUnit.skill.canActivate, true);
    }

    const timeSkill = time.get(state).skill.ref;
    state = skills.setState(state, timeSkill, { eligible: true });
    assert.equal(read(time).skill.canActivate, true, "full SP alone did not establish readiness");
    const activated = skills.activate(state, timeSkill, null);
    assert.ok(activated.value);
    state = activated.state;
    assert.deepEqual(read(time).skill, {
        sp: { current: 5, max: 10, requirement: 8, cost: 5 },
        activation: { type: "TIME", remainingTicks: 60, totalTicks: 60 },
        canActivate: false, trigger: "MANUAL",
    });
    state = step(state, []);
    state = skills.extendTime(state, activated.value, 15);
    assert.deepEqual(read(time).skill.activation, { type: "TIME", remainingTicks: 74, totalTicks: 75 });

    const ammoActivation = skills.activate(state, ammo.get(state).skill.ref, null);
    assert.ok(ammoActivation.value);
    state = ammoActivation.state;
    assert.deepEqual(read(ammo).skill.activation, { type: "AMMO", remaining: 4, initial: 4 });
    state = skills.consume(state, ammoActivation.value, 2).state;
    assert.deepEqual(read(ammo).skill.activation, { type: "AMMO", remaining: 2, initial: 4 });
    state = skills.replenish(state, ammoActivation.value, 1).state;
    assert.deepEqual(read(ammo).skill.activation, { type: "AMMO", remaining: 3, initial: 4 });
});

test("projection classifies effects by definition ID, merges shield presence, and reads live barrier amounts", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { modify } = await import("arkbattle/core/battle/deployment/dp/index.js");
    const effects = await import("arkbattle/core/effect/index.js");
    const { bind, stun, applyColdForEnemy, applyColdForAlly } = await import("arkbattle/core/effects/abnormal/index.js");
    const { coldImmunity, frozenImmunity } = await import("arkbattle/core/effects/abnormal/index.js");
    const { barrier } = await import("arkbattle/core/effects/protection.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_311_mudrok", "char_484_robrta"],
    });
    let state = modify(scenario.createInitialState(), 99);
    const deploy = (id, tilePosition) => {
        const card = cards.all(state).find((entry) => entry.unitDefinition.id === id);
        assert.ok(card);
        const result = cards.deploy(state, {
            card: cards.ref(card), tilePosition, direction: "RIGHT", quote: null, restrictions: [],
        });
        assert.ok(result.value);
        state = result.state;
        return result.value;
    };
    const mudrock = deploy("char_311_mudrok", [4, 2]);
    const roberta = deploy("char_484_robrta", [6, 4]);
    const machine = deploy("token_10018_robrta_mach", [3, 2]);

    const mudrockShield = effects.forHost(state, mudrock).find((effect) => effect.definition.id === "mudrock/shield");
    const machineShield = effects.forHost(state, mudrock).find((effect) => effect.definition.id === "roberta/machine-shield");
    assert.ok(mudrockShield?.state.layers > 0);
    assert.equal(machineShield?.source, machine);

    const initial = { source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true };
    const copiedStun = { ...stun };
    assert.notEqual(copiedStun, stun);
    for (const definition of [copiedStun, { ...copiedStun }, barrier(12.4), barrier(5.2)]) {
        const result = effects.install(state, mudrock, definition, initial);
        assert.ok(result.value);
        state = result.state;
    }
    const inactive = effects.install(state, mudrock, { ...bind }, { ...initial, enabled: false });
    assert.equal(inactive.value.get(inactive.state).lifecycle, "INACTIVE");
    state = inactive.state;

    const readStatuses = (definitionId = "char_311_mudrok") => projectBattleSnapshot(state, scenario.resolveLabel).units.find(
        (unit) => unit.definitionId === definitionId,
    ).statuses;
    const statuses = readStatuses();
    assert.equal(statuses.filter((status) => status.kind === "STUN").length, 1);
    assert.equal(statuses.some((status) => status.kind === "BIND"), false);
    assert.deepEqual(statuses.filter((status) => status.kind === "SHIELD"), [{ kind: "SHIELD" }]);
    assert.deepEqual(statuses.filter((status) => status.kind === "BARRIER"), [
        { kind: "BARRIER", amount: 18 },
    ]);

    state = effects.setState(state, effects.ref(mudrockShield), { ...mudrockShield.state, layers: 0 });
    assert.deepEqual(readStatuses().filter((status) => status.kind === "SHIELD"), [{ kind: "SHIELD" }],
        "an active Makeup Machine still shields Mudrock after she runs out of her own layers");
    state = effects.setEnabled(state, effects.ref(machineShield), false);
    assert.deepEqual(readStatuses().filter((status) => status.kind === "SHIELD"), [],
        "an exhausted Mudrock shield and an inactive Makeup Machine do not show shield presence");
    assert.deepEqual(readStatuses().filter((status) => status.kind === "BARRIER"), [{ kind: "BARRIER", amount: 18 }]);
    state = applyColdForEnemy(state, mudrock, null, 100);
    state = applyColdForEnemy(state, mudrock, null, 100);
    assert.equal(readStatuses().some(status => status.kind === "COLD"), true);
    assert.equal(readStatuses().some(status => status.kind === "FROZEN"), true);
    const coldImmune = effects.install(state, mudrock, coldImmunity, initial);
    state = coldImmune.state;
    assert.equal(readStatuses().some(status => status.kind === "COLD"), false);
    assert.equal(readStatuses().some(status => status.kind === "FROZEN"), true);
    const freezeImmune = effects.install(state, mudrock, frozenImmunity, initial);
    state = freezeImmune.state;
    assert.equal(readStatuses().some(status => status.kind === "FROZEN"), false);
    state = effects.remove(state, coldImmune.value);
    state = effects.remove(state, freezeImmune.value);
    assert.equal(readStatuses().some(status => status.kind === "COLD"), true);
    assert.equal(readStatuses().some(status => status.kind === "FROZEN"), true);

    state = applyColdForAlly(state, roberta, null, 100);
    assert.equal(readStatuses("char_484_robrta").some(status => status.kind === "COLD"), true);
    assert.equal(readStatuses("char_484_robrta").some(status => status.kind === "FROZEN"), false);
    state = applyColdForAlly(state, roberta, null, 100);
    assert.equal(readStatuses("char_484_robrta").some(status => status.kind === "COLD"), false);
    assert.equal(readStatuses("char_484_robrta").some(status => status.kind === "FROZEN"), true);
});

test("TacticalUnitRenderer distinguishes co-tile SUPPORT platform and OCCUPANT operator via Three.js raycast and renders shield presence", async () => {
    const { TacticalUnitRenderer } = await server.ssrLoadModule("/src/stage/unit-renderer.ts");
    const { BoardCamera } = await server.ssrLoadModule("/src/stage/camera.ts");
    const { SUPPORT_LIFT_Y, HIGHLAND_Y, AIR_HOVER_Y } = await server.ssrLoadModule("/src/stage/space.ts");

    const renderer = new TacticalUnitRenderer();
    const camera = new BoardCamera();
    camera.fitMap(6, 10, 1280, 720);
    assert.equal(camera.camera.fov, 40);
    const pitch = Math.asin(Math.abs(camera.camera.getWorldDirection(new THREE.Vector3()).y));
    assert.ok(Math.abs(THREE.MathUtils.radToDeg(pitch) - 60) < 1e-6);

    const baseUnit = {
        id: 1,
        profession: null,
        rank: null,
        layer: "GROUND",
        position: [3, 2],
        tile: [3, 2],
        deployDirection: null,
        horizontalFacing: null,
        present: true,
        radius: 0.25,
        hp: { current: 2500, max: 2500 },
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
        attackPulse: 0,
        hitFlash: 0,
    };
    const platform = {
        ...baseUnit,
        key: "unit:platform",
        definitionId: "trap_1106_achplat",
        label: "射击台",
        side: "ALLY",
        role: "DEVICE",
        visualKind: "PLATFORM",
        occupancySlot: "SUPPORT",
    };
    const operator = {
        ...baseUnit,
        key: "unit:operator",
        id: 2,
        definitionId: "char_208_melan",
        label: "玫兰莎",
        side: "ALLY",
        role: "OPERATOR",
        visualKind: "OPERATOR",
        occupancySlot: "OCCUPANT",
        deployDirection: "RIGHT",
        horizontalFacing: "RIGHT",
        statuses: [{ kind: "SHIELD" }],
    };

    // Platform created first (worst-case insertion order), operator mounted on the same tile.
    renderer.sync([platform, operator], () => 0, 0.016);
    renderer.group.updateMatrixWorld(true);
    const [platformRoot, mountedOperatorRoot] = renderer.group.children;
    const platformBody = platformRoot.children[0].children[0];
    const platformBox = new THREE.Box3().setFromObject(platformBody);
    const platformSize = platformBox.getSize(new THREE.Vector3());
    assert.equal(SUPPORT_LIFT_Y, 0.465);
    assert.ok(Math.abs(platformSize.y - SUPPORT_LIFT_Y) < 1e-6);
    assert.ok(Math.abs(platformSize.x - 0.94) < 1e-6);
    assert.ok(Math.abs(platformBox.max.y - mountedOperatorRoot.position.y) < 1e-6, "occupant feet must coincide with the platform's real top");
    const { OverlayRenderer } = await server.ssrLoadModule("/src/stage/overlay-mesh.ts");
    const { EMPTY_OVERLAY } = await import("arkbattle-web");
    const overlays = new OverlayRenderer();
    overlays.sync({ ...EMPTY_OVERLAY, selectedUnitKey: operator.key }, [platform, operator], [], () => 0, () => 0, 0);
    assert.ok(Math.abs(overlays.group.children[1].position.y - (SUPPORT_LIFT_Y + 0.04)) < 1e-6);
    overlays.dispose();

    // Ray aiming at operator body/head must select the operator, never the shooting platform.
    const camPos = camera.camera.position.clone();
    for (const targetY of [SUPPORT_LIFT_Y + 0.3, SUPPORT_LIFT_Y + 0.65]) {
        const dir = new THREE.Vector3(3, targetY, -2).sub(camPos).normalize();
        const ray = new THREE.Raycaster(camPos, dir);
        assert.equal(renderer.pickUnit(ray), "unit:operator");
    }

    // Ray aiming at the exposed rim of the shooting platform selects the platform independently.
    const rimDir = new THREE.Vector3(3.44, SUPPORT_LIFT_Y / 2, -2).sub(camPos).normalize();
    const rimRay = new THREE.Raycaster(camPos, rimDir);
    assert.equal(renderer.pickUnit(rimRay), "unit:platform");

    // Verify a shield status activates the shield ring visual.
    let operatorRoot;
    for (const child of renderer.group.children) {
        if (child.position.y > 0.2) {
            operatorRoot = child;
        }
    }
    assert.ok(operatorRoot !== undefined);
    const bodyGroup = operatorRoot.children[0];
    const visibleTorus = bodyGroup.children.some(
        (mesh) => mesh instanceof THREE.Mesh && mesh.geometry instanceof THREE.TorusGeometry && mesh.visible,
    );
    assert.equal(visibleTorus, true, "shield presence must display shield ring");

    // A replay fork may reuse a unit key for another profession without changing its visual kind.
    const baseRing = operatorRoot.children.find(
        (child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.RingGeometry,
    );
    assert.ok(baseRing);
    renderer.sync([platform, { ...operator, profession: "MEDIC" }], () => 0, 0.016);
    assert.ok(renderer.group.children.includes(operatorRoot), "same visual kind need not recreate the model");
    assert.equal(baseRing.material.color.getHex(), 0xa7f3d0, "base ring must use the current profession");
    assert.equal(bodyGroup.children[0].material.color.getHex(), 0x10b981);
    assert.equal(bodyGroup.children[1].material.color.getHex(), 0xa7f3d0);

    const flyer = { ...operator, key: "unit:flyer", role: "ENEMY", side: "ENEMY", visualKind: "ENEMY", rank: "NORMAL", layer: "AIR", occupancySlot: null, tile: null };
    const flyingSummon = { ...operator, key: "unit:summon", role: "SUMMON", visualKind: "SUMMON", layer: "AIR", occupancySlot: null, tile: null };
    const crate = { ...platform, key: "unit:crate", visualKind: "CRATE", occupancySlot: "OCCUPANT" };
    renderer.sync([flyer, flyingSummon, crate], () => HIGHLAND_Y, 0);
    renderer.group.updateMatrixWorld(true);
    const [flyerRoot, summonRoot, crateRoot] = renderer.group.children;
    assert.equal(AIR_HOVER_Y, 1.3);
    assert.ok(Math.abs(flyerRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6, "enemy flight is relative to the road, not raised terrain");
    assert.ok(Math.abs(summonRoot.position.y - (HIGHLAND_Y + AIR_HOVER_Y + 0.02)) < 1e-6);
    const crateBodySize = new THREE.Box3().setFromObject(crateRoot.children[0].children[0]).getSize(new THREE.Vector3());
    assert.ok(Math.abs(crateBodySize.x - 0.84) < 1e-6 && Math.abs(crateBodySize.y - 0.74) < 1e-6);
    renderer.sync([flyer, flyingSummon, crate], () => 0, 0);
    assert.ok(Math.abs(flyerRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6);
    assert.ok(Math.abs(summonRoot.position.y - (AIR_HOVER_Y + 0.02)) < 1e-6);

    renderer.dispose();
});

test("HudLayer hides and restores the HP bar when a reused unit key changes Vitality", async () => {
    const { HudLayer } = await server.ssrLoadModule("/src/stage/hud-layer.ts");
    // Minimal DOM surface used by the imperative HUD; no browser or DOM dependency is needed.
    class Element {
        children = [];
        style = {};
        append(...children) {
            this.children.push(...children);
        }
        remove() {}
    }
    const originalDocument = globalThis.document;
    globalThis.document = { createElement: () => new Element() };
    const host = new Element();
    let hud;
    try {
        hud = new HudLayer(host);
        const unit = {
            key: "unit:1",
            label: "Test",
            side: "ALLY",
            role: "OPERATOR",
            rank: null,
            visualKind: "OPERATOR",
            layer: "GROUND",
            position: [0, 0],
            occupancySlot: null,
            tile: null,
            present: true,
            hp: { current: 25, max: 100 },
            skill: null,
            ep: null,
            statuses: [],
        };
        const camera = {
            worldToScreen: () => ({ x: 0, y: 0, visible: true }),
            projectWorldPoint: () => ({ x: 0, y: 0, visible: true }),
            screenScale: () => ({ x: 60, y: 60 }),
        };
        const sync = (value) => hud.sync([value], [], camera, () => 0, () => 0, 100, 100);
        sync(unit);
        const unitLayer = host.children[0].children[1];
        const root = unitLayer.children[0];
        const head = root.children.find((node) => node.className === "ark-unit-hud-head");
        const bars = root.children.find((node) => node.className === "ark-unit-hud-bars");
        const hpBar = bars.children.find((node) => node.className === "ark-bar ark-bar-hp");
        assert.ok(hpBar);
        assert.equal(hpBar.style.display, "block");
        assert.equal(hpBar.children[0].style.width, "25.0%");
        sync({ ...unit, hp: null });
        assert.equal(hpBar.style.display, "none");
        sync({ ...unit, hp: { current: 75, max: 100 }, role: "ENEMY", side: "ENEMY", rank: "NORMAL" });
        assert.equal(hpBar.style.display, "block");
        assert.equal(hpBar.children[0].style.width, "75.0%");
        assert.equal(hpBar.children[0].style.background, "#f0902c");
        const anchor = new THREE.Vector3(3, 2, 1);
        const projectedPoints = [];
        camera.projectWorldPoint = (point) => {
            projectedPoints.push(point);
            return point === anchor ? { x: 20, y: 30, visible: true } : { x: 0, y: 0, visible: true };
        };
        hud.sync([unit], [], camera, () => 0, () => 0, 100, 100, () => anchor);
        assert.equal(projectedPoints[1], anchor);
        assert.equal(head.style.transform, "translate(20.0px, 30.0px) translate(-50%, -100%)");
        assert.equal(bars.style.transform, "translate(0.0px, 4.8px) translateX(-50%)");

        let projectedHeight = 0;
        camera.worldToScreen = (_world, height) => {
            projectedHeight = height;
            return { x: 0, y: 0, visible: true };
        };
        hud.sync([{ ...unit, role: "ENEMY", side: "ENEMY", layer: "AIR" }], [], camera, () => 0.42, () => 0.98, 100, 100);
        assert.ok(Math.abs(projectedHeight - (1.3 + 0.98)) < 1e-6, "enemy flight HUD uses the same road-plane base as its body");
        assert.ok(Math.abs(projectedPoints.at(-1).y - 1.3) < 1e-6);
        hud.sync([{ ...unit, layer: "AIR" }], [], camera, () => 0.42, () => 0.98, 100, 100);
        assert.ok(Math.abs(projectedHeight - (0.42 + 1.3 + 0.98)) < 1e-6);
        assert.ok(Math.abs(projectedPoints.at(-1).y - (0.42 + 1.3)) < 1e-6);
    } finally {
        hud?.dispose();
        if (originalDocument === undefined) {
            delete globalThis.document;
        } else {
            globalThis.document = originalDocument;
        }
    }
});

test("BoardPresentation snaps position on APPEAR without interpolating from disappeared coordinates", async () => {
    const { BoardPresentation, EMPTY_OVERLAY } = await import("arkbattle-web");

    const map = { rows: 3, columns: 3, tiles: [], markers: [] };
    const unitBase = {
        key: "unit:1",
        id: 1,
        definitionId: "enemy_test",
        label: "Test",
        side: "ENEMY",
        role: "ENEMY",
        rank: "NORMAL",
        visualKind: "ENEMY",
        occupancySlot: null,
        profession: null,
        layer: "GROUND",
        tile: null,
        deployDirection: null,
        horizontalFacing: "LEFT",
        radius: 0.2,
        hp: { current: 100, max: 100 },
        skill: null,
        ep: null,
        statuses: [],
        draggable: false,
    };
    const prev = {
        tick: 10,
        map,
        units: [{ ...unitBase, present: false, position: [0, 0] }],
        projectiles: [],
    };
    const curr = {
        tick: 11,
        map,
        units: [{ ...unitBase, present: true, position: [2, 2] }],
        projectiles: [],
    };

    const presentation = new BoardPresentation();
    const scene = presentation.composeScene(prev, curr, 0.5, EMPTY_OVERLAY);
    assert.deepEqual(scene.units[0].position, [2, 2]);
});

test("ProceduralBoardSurface uses banker's rounding for half-tile elevation and places foundation below hole tiles", async () => {
    const { ProceduralBoardSurface } = await server.ssrLoadModule("/src/stage/board-mesh.ts");
    const { HOLE_Y, HIGHLAND_Y, LOWLAND_Y, roundToEven } = await server.ssrLoadModule(
        "/src/stage/space.ts",
    );

    assert.equal(roundToEven(2.5), 2);
    assert.equal(roundToEven(1.5), 2);

    const surface = new ProceduralBoardSurface();
    surface.sync({
        rows: 2,
        columns: 4,
        tiles: [
            { col: 2, row: 1, elevation: "LOWLAND", placement: "MELEE", terrain: "NORMAL", allowsBlocking: true, walkCost: 1 },
            { col: 3, row: 1, elevation: "HIGHLAND", placement: "RANGED", terrain: "NORMAL", allowsBlocking: false, walkCost: 1 },
            { col: 1, row: 1, elevation: "LOWLAND", placement: "NONE", terrain: "HOLE", allowsBlocking: false, walkCost: 1 },
        ],
        markers: [],
    });

    assert.equal(surface.surfaceHeightAt([2.5, 1]), LOWLAND_Y);
    assert.equal(HIGHLAND_Y, 0.42);
    assert.equal(surface.surfaceHeightAt([3, 1]), HIGHLAND_Y);
    assert.equal(surface.surfaceHeightAt([1, 1]), HOLE_Y);
    for (const tileGroup of surface.group.children[1].children) {
        for (const mesh of tileGroup.children.slice(0, 2)) {
            assert.equal(mesh.geometry.parameters.width, 1, "tile body and cap span the entire logical cell");
            assert.equal(mesh.geometry.parameters.depth, 1);
        }
    }

    const slabGroup = surface.group.children[0];
    const slab = slabGroup.children[0];
    slab.geometry.computeBoundingBox();
    const slabTopY = slab.position.y + slab.geometry.boundingBox.max.y;
    assert.ok(slabTopY < HOLE_Y, `foundation top (${slabTopY}) must be below HOLE_Y (${HOLE_Y})`);

    surface.dispose();
});

test("a shooting platform changes combat placement without rendering a second highland underneath it", async () => {
    const { get: getTile } = await import("arkbattle/core/battlefield/map/map.js");
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { ProceduralBoardSurface } = await server.ssrLoadModule("/src/stage/board-mesh.ts");
    const { LOWLAND_Y } = await server.ssrLoadModule("/src/stage/space.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_258_podego"],
    });
    const battle = scenario.createInitialState();
    const position = [3, 2];
    const tile = getTile(battle.battlefield.map, position);
    assert.equal(tile.definition.initial.elevation, "LOWLAND");
    assert.equal(tile.state.elevation, "HIGHLAND");
    assert.equal(tile.state.placement, "RANGED");

    const snapshot = projectBattleSnapshot(battle, scenario.resolveLabel);
    const ground = snapshot.map.tiles.find((tile) => tile.col === position[0] && tile.row === position[1]);
    assert.equal(ground.elevation, "LOWLAND");
    assert.equal(ground.placement, "RANGED");
    const surface = new ProceduralBoardSurface();
    try {
        surface.sync(snapshot.map);
        assert.equal(surface.tileTopHeight(position), LOWLAND_Y);
    } finally {
        surface.dispose();
    }

    const available = [...cards.all(battle)];
    const melee = available.find((card) => card.unitDefinition.id === "char_208_melan");
    const ranged = available.find((card) => card.unitDefinition.id === "char_258_podego");
    const permitsPlatform = (card) => cards.positions(battle, cards.ref(card))
        .some(([col, row]) => col === position[0] && row === position[1]);
    assert.equal(permitsPlatform(melee), false);
    assert.equal(permitsPlatform(ranged), true);
});

test("resolveDirectionFromProjection hits all four visible arrows even on narrow viewports where arrows are 16-19px away", async () => {
    const { resolveDirectionFromProjection } = await server.ssrLoadModule("/src/stage/pointer.ts");

    const narrowWheel = {
        center: { x: 195, y: 100 },
        arrows: {
            UP: { x: 195, y: 84 },
            RIGHT: { x: 214, y: 100 },
            DOWN: { x: 195, y: 116 },
            LEFT: { x: 176, y: 100 },
        },
    };

    assert.equal(resolveDirectionFromProjection(195, 84, narrowWheel).direction, "UP");
    assert.equal(resolveDirectionFromProjection(214, 100, narrowWheel).direction, "RIGHT");
    assert.equal(resolveDirectionFromProjection(195, 116, narrowWheel).direction, "DOWN");
    assert.equal(resolveDirectionFromProjection(176, 100, narrowWheel).direction, "LEFT");
    assert.equal(resolveDirectionFromProjection(195, 100, narrowWheel).direction, null);
    assert.equal(resolveDirectionFromProjection(320, 100, narrowWheel).direction, "RIGHT");
});

test("OverlayRenderer pools highlights and projectiles, hides off-canvas ghost, and renders picker above terrain without depth occlusion", async () => {
    const { OverlayRenderer } = await server.ssrLoadModule("/src/stage/overlay-mesh.ts");
    const { PICKER_Y_OFFSET } = await server.ssrLoadModule("/src/stage/space.ts");
    const { EMPTY_OVERLAY } = await import("arkbattle-web");

    const overlays = new OverlayRenderer();
    const highlights = Array.from({ length: 12 }, (_, i) => ({
        position: [i % 6, Math.floor(i / 6)],
        kind: "DEPLOY_VALID",
    }));
    const projectiles = [{ key: "proj:1", position: [3, 2], previousPosition: [2.5, 2], side: "ALLY", kind: "bolt" }];
    const overlay = {
        ...EMPTY_OVERLAY,
        highlights,
        dragGhost: { label: "Melantha", side: "ALLY", tile: null, valid: false, worldPosition: null },
        directionPicker: {
            tile: [4, 2],
            direction: "RIGHT",
            previewRanges: { UP: [], RIGHT: [], DOWN: [], LEFT: [] },
            label: "Melantha",
        },
    };

    overlays.sync(overlay, [], projectiles, () => 0, () => 0, 0.016);
    const highlightsGroup = overlays.group.children[0];
    const projectilesGroup = overlays.group.children[2];
    const ghostGroup = overlays.group.children[3];
    const pickerGroup = overlays.group.children[4];

    assert.equal(ghostGroup.visible, false, "off-canvas drag ghost must be hidden");
    assert.equal(pickerGroup.position.y, PICKER_Y_OFFSET);
    for (const child of pickerGroup.children) {
        assert.equal(child.material.depthTest, false);
        assert.ok(child.renderOrder > 0);
        assert.equal(child.position.y, 0);
    }

    const firstHighlightChildren = [...highlightsGroup.children];
    for (const child of firstHighlightChildren) {
        assert.ok(child.renderOrder < 0, "tile highlighting is drawn below transparent actors");
        assert.equal(child.material.depthWrite, false);
    }
    const firstProj = projectilesGroup.children[0];

    overlays.sync(overlay, [], projectiles, () => 0, () => 0, 0.016);
    for (let i = 0; i < firstHighlightChildren.length; i++) {
        assert.strictEqual(highlightsGroup.children[i], firstHighlightChildren[i]);
    }
    assert.strictEqual(projectilesGroup.children[0], firstProj, "projectile mesh must be reused across frames");

    overlays.dispose();
});

test("projectRangeTiles rotates RIGHT-facing offsets cleanly and clamps to map bounds", async () => {
    const { projectRangeTiles, buildPreviewRanges } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const battle = createSandboxScenario({ squadSeed: 1 }).createInitialState();
    const map = battle.battlefield.map;
    const relative = [
        [0, 0],
        [1, 0],
    ];

    assert.deepEqual(projectRangeTiles(map, [2, 2], relative, "UP"), [
        [2, 2],
        [2, 3],
    ]);
    assert.deepEqual(projectRangeTiles(map, [0, 0], relative, "LEFT"), [[0, 0]]);

    const allDirs = buildPreviewRanges(map, [5, 2], relative);
    assert.deepEqual(allDirs.RIGHT, [
        [5, 2],
        [6, 2],
    ]);
    assert.deepEqual(allDirs.DOWN, [
        [5, 2],
        [5, 1],
    ]);
});

test("built dual entries share runtime Core identity with external callers", async () => {
    assert.equal(existsSync(path.join(webRoot, "dist/lib/index.js")), true);
    assert.equal(existsSync(path.join(webRoot, "dist/lib/index.d.ts")), true);
    assert.equal(existsSync(path.join(webRoot, "dist/lib/integration.js")), true);
    assert.equal(existsSync(path.join(webRoot, "dist/lib/integration.d.ts")), true);

    const stageLib = await import("arkbattle-web");
    const integrationLib = await import("arkbattle-web/integration");

    // Stage entry exposes only stable facade + Scene types, zero Core/Runner/Sandbox.
    assert.equal(typeof stageLib.BoardStage, "function");
    assert.equal(typeof stageLib.BoardPresentation, "function");
    assert.equal("BattleRunner" in stageLib, false);
    assert.equal("BoardCamera" in stageLib, false);
    assert.equal("App" in stageLib, false);

    // Integration entry shares the exact same Core module instance as external callers:
    // external normal terrain must project as NORMAL (not OTHER), and external tick hooks must execute!
    const { initialize, initialUnit } = await import("arkbattle/core/battle/index.js");
    const { create: createMap } = await import("arkbattle/core/battlefield/map/map.js");
    const { create: createTile } = await import("arkbattle/core/battlefield/map/tile.js");
    const { Tiles } = await import("arkbattle/core/battlefield/map/tiles.js");
    const { Hooks } = await import("arkbattle/core/hook.js");
    const { tick: unitTickHook } = await import("arkbattle/core/unit/hook.js");
    const { all: allUnits, ref: unitRef } = await import("arkbattle/core/unit/index.js");
    const { normal } = await import("arkbattle/content/terrain/definition.js");
    const siteConditions = await import("arkbattle/content/terrain/condition.js");

    let hookCalls = 0;
    const map = createMap(
        1,
        1,
        Tiles.empty().add(
            createTile({
                terrain: normal.create({}),
                initial: {
                    elevation: "LOWLAND",
                    allowsBlocking: true,
                    placement: "MELEE",
                    passability: "ALL",
                    collision: null,
                    siteCondition: siteConditions.normal,
                    walkCost: 1,
                },
            }),
        ),
        [],
        [],
    );
    const externalState = initialize({
        moveMultiplier: 1,
        pushMultiplier: 1,
        rngState: 1,
        map,
        deployment: {
            costCeiling: 99,
            dp: { initial: 10, min: 0, max: 99, recoveryInterval: 30 },
            slot: { limit: 1 },
        },
        lifePoints: { balance: 1, temporary: 0 },
        initialCards: [],
        initialEffects: [],
        initialUnits: [
            initialUnit({
                definition: {
                    id: "external-probe",
                    skill: {
                        definition: {
                            id: "external-probe/skill",
                            initialize: (state) => ({ state, value: {} }),
                            sp: null,
                            activation: null,
                        },
                    },
                    hooks: Hooks.empty().set(unitTickHook, {
                        id: "external/tick-probe",
                        priority: 0,
                        invoke: (state) => {
                            hookCalls += 1;

                            return { state, value: undefined };
                        },
                    }),
                },
                position: [0, 0],
                hooks: Hooks.empty(),
                initial: {},
            }),
        ],
        schedule: { waves: [], branches: {} },
    });

    const mapView = integrationLib.projectMap(externalState.battlefield.map);
    assert.equal(mapView.tiles[0].terrain, "NORMAL", "built projection must share Terrain definition identity");

    const runner = new integrationLib.BattleRunner(externalState);
    const recorded = runner.stepOnce();
    assert.equal(hookCalls, 1, "built BattleRunner must share Hook Key identity with external Core");
    runner.stepOnce();
    runner.seek(0);
    assert.equal(runner.stepOnce(), recorded);
    assert.equal(hookCalls, 2, "historical playback must not invoke Core again");
    runner.seek(0);
    const revision = runner.timelineRevision();
    runner.enqueue({ type: "SKILL", ref: unitRef([...allUnits(externalState)][0]), operation: "ACTIVATE" });
    const forked = runner.stepOnce();
    assert.notEqual(forked, recorded);
    assert.equal(hookCalls, 3, "commanded historical playback must invoke Core exactly once");
    assert.equal(runner.historyLength(), 2);
    assert.equal(runner.timelineRevision(), revision + 1);
});

test("sandbox scenario resolves all 20 operators from pinned game tables, draws 12 random operators, spawns Roberta makeup machines, and projects structured statuses", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { hasRangeDefinition } = await import("arkbattle/core/unit/capability/range/index.js");
    const { BattleRunner, projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createOperatorPool } = await server.ssrLoadModule("/src/sandbox/operators.ts");
    const { createSandboxScenario, MAX_SQUAD_SIZE } = await server.ssrLoadModule(
        "/src/sandbox/scenario.ts",
    );
    const pool = createOperatorPool();
    assert.equal(pool.operators.length, 20);
    for (const entry of pool.operators) {
        assert.ok(hasRangeDefinition(entry.card.unitDefinition), `${entry.id} must carry its own range definition`);
        assert.ok(entry.card.unitDefinition.range.tiles.length > 0);
    }

    const squadA = [...cards.all(createSandboxScenario({ squadSeed: 101 }).createInitialState())].map(
        (card) => card.unitDefinition.id,
    );
    const squadB = [...cards.all(createSandboxScenario({ squadSeed: 202 }).createInitialState())].map(
        (card) => card.unitDefinition.id,
    );
    assert.equal(squadA.length, MAX_SQUAD_SIZE);
    assert.equal(new Set(squadA).size, MAX_SQUAD_SIZE);
    assert.equal(squadB.length, MAX_SQUAD_SIZE);
    assert.notDeepEqual(squadA, squadB);

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: [
            "char_237_gravel",
            "char_484_robrta",
            "char_258_podego",
            "char_4165_ctrail",
            "char_337_utage",
            "char_355_ethan",
            "char_381_bubble",
            "char_150_snakek",
        ],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const initialCards = [...cards.all(runner.currentState())];

    assert.equal(initialCards.length, 12);
    for (const id of [
        "char_237_gravel",
        "char_484_robrta",
        "char_258_podego",
        "char_4165_ctrail",
        "char_337_utage",
        "char_355_ethan",
        "char_381_bubble",
        "char_150_snakek",
    ]) {
        const card = initialCards.find((card) => card.unitDefinition.id === id);
        assert.ok(card, `expected ${id} in sandbox roster`);
        assert.notEqual(scenario.resolveLabel(id), id);
        assert.ok(hasRangeDefinition(card.unitDefinition));
    }

    const gravelCard = initialCards.find((card) => card.unitDefinition.id === "char_237_gravel");
    const robertaCard = initialCards.find((card) => card.unitDefinition.id === "char_484_robrta");
    assert.ok(gravelCard && robertaCard);

    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(gravelCard),
        tilePosition: [6, 4],
        direction: "LEFT",
    });
    runner.stepOnce();
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(robertaCard),
        tilePosition: [4, 2],
        direction: "RIGHT",
    });
    runner.stepOnce();

    const state = runner.currentState();
    const machineCard = [...cards.all(state)].find(
        (card) => card.unitDefinition.id === "token_10018_robrta_mach",
    );
    assert.ok(machineCard !== undefined, "deploying Roberta should add Makeup Machine card");
    assert.equal(scenario.resolveLabel("token_10018_robrta_mach"), "造型仪");
    assert.equal(hasRangeDefinition(machineCard.unitDefinition), false, "Makeup Machine's protective area is not an attack range");
    assert.deepEqual([...scenario.effectPreviewsByUnitDefId], [...pool.effectPreviews]);
    assert.ok(scenario.effectPreviewsByUnitDefId.get(machineCard.unitDefinition.id).length > 0);
    assert.deepEqual([...scenario.skillPreviewsByUnitDefId.keys()], ["char_311_mudrok"]);

    const snapshot = projectBattleSnapshot(state, scenario.resolveLabel);
    const gravelSnap = snapshot.units.find((unit) => unit.definitionId === "char_237_gravel");
    assert.ok(gravelSnap !== undefined);
    assert.ok(
        gravelSnap.statuses.some((status) => status.kind === "BARRIER" && status.amount > 0),
        "expected structured BARRIER status on Gravel",
    );
});

test("sandbox cards preserve their melee and ranged deployment eligibility", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const meleeIds = ["char_208_melan", "char_311_mudrok", "char_4165_ctrail"];
    const rangedIds = ["char_180_amgoat", "char_258_podego"];
    const state = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: [...meleeIds, ...rangedIds],
    }).createInitialState();

    for (const id of [...meleeIds, ...rangedIds]) {
        const card = cards.all(state).find((entry) => entry.unitDefinition.id === id);
        assert.ok(card);
        const positions = cards.positions(state, cards.ref(card));
        const has = (tile) => positions.some(([x, y]) => x === tile[0] && y === tile[1]);
        assert.equal(has([6, 4]), meleeIds.includes(id), `${id} melee tile`);
        assert.equal(has([3, 5]), rangedIds.includes(id), `${id} ranged tile`);
        assert.equal(has([0, 5]), false, `${id} non-deployable tile`);
    }
});

test("Cloudtrail S1 projects no SP while S2 retains its real SP resource", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { loadTables } = await import("arkbattle/data/load.js");
    const { resolve } = await import("arkbattle/content/operators/specialist/skyranger/cloudtrail/parameters.js");
    const { BattleRunner, projectBattleSnapshot, unitKeyForId } = await import("arkbattle-web/integration");
    const { sandboxOperators } = await server.ssrLoadModule("virtual:sandbox-data");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { selectUiSnapshot } = await server.ssrLoadModule("/src/sandbox/selectors.ts");
    const tables = await loadTables(new URL("../../assets/arknights-game-data/zh_CN/gamedata/excel/", import.meta.url));
    const original = sandboxOperators.cloudtrail;
    try {
        for (const skillIndex of [0, 1]) {
            sandboxOperators.cloudtrail = resolve({
                elite: 2, level: 70, potential: 6, trust: 100, module: null, skillIndex, skillLevel: 10,
            }, tables);
            const id = "char_4165_ctrail";
            const scenario = createSandboxScenario({ pinnedIds: [id], squadSeed: 20261129 });
            const state = scenario.createInitialState();
            const card = cards.all(state).find(entry => entry.unitDefinition.id === id);
            const deployed = cards.deploy(state, {
                card: card.ref, tilePosition: [6, 4], direction: "LEFT", quote: null, restrictions: [],
            });
            assert.ok(deployed.value);
            const unit = deployed.value.get(deployed.state);
            const projected = projectBattleSnapshot(deployed.state, scenario.resolveLabel).units.find(
                entry => entry.definitionId === id,
            );
            const selected = selectUiSnapshot(
                new BattleRunner(deployed.state), scenario, unitKeyForId(unit.ref.id), null, null,
            ).selectedUnit;
            if (skillIndex === 0) {
                assert.equal(projected.skill.sp, null);
                assert.equal(selected.skill.sp, null);
                assert.equal(projected.skill.trigger, "PASSIVE");
            } else {
                assert.equal(projected.skill.sp.max, unit.skill.definition.sp.capacity);
                assert.equal(selected.skill.sp.max, unit.skill.definition.sp.capacity);
                assert.equal(projected.skill.trigger, "MANUAL");
            }
        }
    } finally {
        sandboxOperators.cloudtrail = original;
    }
});

test("sandbox installs roster effects only for the selected squad, after terrain controllers", async () => {
    const { forHost } = await import("arkbattle/core/effect/index.js");
    const { sandboxOperators } = await server.ssrLoadModule("virtual:sandbox-data");
    const { createOperatorPool } = await server.ssrLoadModule("/src/sandbox/operators.ts");
    const { createSandboxScenario, MAX_SQUAD_SIZE } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const eyjafjallaId = "char_180_amgoat";
    const effectId = "eyjafjalla/flame-breath";
    const selected = { pinnedIds: [eyjafjallaId], squadSeed: 20261129 };
    const initialEffectIds = (options) => forHost(
        createSandboxScenario(options).createInitialState(), null,
    ).map((effect) => effect.definition.id).toArray();
    const terrainEffects = initialEffectIds(selected);
    assert.deepEqual(terrainEffects, [
        "terrain/infection/controller",
        "terrain/mire/controller",
        "terrain/smog/controller",
        "terrain/hole/controller",
    ]);

    // Keep the real pool configuration unchanged; resolve a supported X3 configuration for this test.
    const { loadTables } = await import("arkbattle/data/load.js");
    const { resolve } = await import("arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js");
    const tables = await loadTables(new URL("../../assets/arknights-game-data/zh_CN/gamedata/excel/", import.meta.url));
    const original = sandboxOperators.eyjafjalla;
    try {
        sandboxOperators.eyjafjalla = resolve({
            elite: 2, level: 90, potential: 1, trust: 100,
            module: { id: "uniequip_002_amgoat", level: 3 }, skillIndex: 2, skillLevel: 10,
        }, tables);
        const excluded = createOperatorPool().operators
            .filter((entry) => entry.id !== eyjafjallaId)
            .slice(0, MAX_SQUAD_SIZE)
            .map((entry) => entry.id);
        assert.deepEqual(initialEffectIds(selected), [...terrainEffects, effectId]);
        assert.deepEqual(initialEffectIds({ pinnedIds: excluded, squadSeed: 20261129 }), terrainEffects);
    } finally {
        sandboxOperators.eyjafjalla = original;
    }
});

test("SandboxController scans legal positions only for the dragged card at each tick", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const draggedId = "char_208_melan";
    const otherId = "char_237_gravel";
    const firstTile = [6, 4];
    const secondTile = [4, 2];
    const checks = [];
    const baseScenario = createSandboxScenario({ squadSeed: 20261129, pinnedIds: [draggedId, otherId] });
    const scenario = {
        ...baseScenario,
        createInitialState() {
            let state = baseScenario.createInitialState();
            for (const id of [draggedId, otherId]) {
                const card = cards.all(state).find((entry) => entry.unitDefinition.id === id);
                assert.ok(card);
                state = cards.setRestriction(state, cards.ref(card), {
                    id: "test/drag-legal-tiles",
                    group: null,
                    value: {
                        allows(battle, { request }) {
                            const position = request.tilePosition;
                            checks.push({ id, tick: battle.tick, position });
                            const allowed = battle.tick % 2 === 0 ? firstTile : secondTile;
                            return id !== draggedId || (position[0] === allowed[0] && position[1] === allowed[1]);
                        },
                    },
                });
            }
            return state;
        },
    };
    const controller = new SandboxController(scenario, () => {});
    const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === draggedId);
    assert.ok(card);
    assert.deepEqual(checks, [], "reading the hand must not scan deployment tiles");

    // Compare the restriction calls to exactly one Core positions query for each stepped State.
    const verifyScans = (tile, stepped = [controller.currentState()]) => {
        const state = controller.currentState();
        const actualChecks = checks.splice(0);
        let positions;
        for (const tick of stepped) {
            positions = cards.positions(tick, card.ref);
        }
        assert.deepEqual(positions, [tile]);
        const expectedChecks = checks.splice(0);
        assert.ok(expectedChecks.length > 0);
        assert.deepEqual(actualChecks, expectedChecks, "only the chosen card gets one scan per tick");

        const overlay = controller.buildOverlay(state);
        assert.deepEqual(overlay.highlights, [{ position: tile, kind: "DEPLOY_VALID" }]);
        assert.deepEqual(controller.buildOverlay(state).highlights, overlay.highlights);
        controller.readUiSnapshot();
        assert.deepEqual(checks, [], "repeated renders and hand reads on the same State do not rescan");
        return overlay;
    };
    const handlers = controller.buildInteractionHandlers();
    controller.beginCardDrag(card, 0, 0, 1);
    handlers.onDragMove(firstTile, firstTile);
    assert.equal(verifyScans(firstTile).dragGhost.valid, true);

    controller.stepOnce();
    assert.equal(verifyScans(secondTile).dragGhost.valid, false);
    controller.stepOnce();
    assert.equal(verifyScans(firstTile).dragGhost.valid, true);

    const anchor = controller.currentState();
    const stepped = [controller.runner.stepOnce(), controller.runner.stepOnce()];
    controller.ingestStepped(anchor, stepped);
    assert.equal(verifyScans(firstTile, stepped).dragGhost.valid, true);

    handlers.onDragCancel();
    controller.stepOnce();
    assert.deepEqual(controller.buildOverlay(controller.currentState()).highlights, []);
    controller.readUiSnapshot();
    assert.deepEqual(checks, [], "cancelling the drag stops the per-tick queries");

    controller.beginCardDrag(card, 0, 0, 2);
    verifyScans(secondTile);
    handlers.onDrop(secondTile);
    assert.deepEqual(checks.splice(0), [{ id: draggedId, tick: controller.currentState().tick, position: secondTile }],
        "drop revalidates only the requested tile, without another map-wide scan");
    assert.deepEqual(controller.buildOverlay(controller.currentState()).directionPicker.tile, secondTile);
    handlers.onDirectionCancel();
    controller.stepOnce();
    assert.equal(controller.buildOverlay(controller.currentState()).directionPicker, null);
    assert.deepEqual(checks, []);
});

test("SandboxController previews the card's base range and projects the selected unit's current range through changes and skill activation", async () => {
    const units = await import("arkbattle/core/unit/index.js");
    const skills = await import("arkbattle/core/unit/capability/skill/index.js");
    const { setTiles, hasRange } = await import("arkbattle/core/unit/capability/range/index.js");
    const { buildPreviewRanges, projectRangeTiles, unitKeyForId } = await import("arkbattle-web/integration");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const scenario = createSandboxScenario({ squadSeed: 20261129, pinnedIds: ["char_328_cammou"] });
    const controller = new SandboxController(scenario, () => {});
    const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === "char_328_cammou");
    assert.ok(card);
    const initial = controller.currentState();
    const map = initial.battlefield.map;
    const base = card.ref.get(initial).unitDefinition.range.tiles;
    const tile = [4, 3];
    const direction = "LEFT";
    controller.togglePause();
    const handlers = controller.buildInteractionHandlers();
    controller.beginCardDrag(card, 0, 0, 1);
    handlers.onDrop(tile);
    assert.deepEqual(
        controller.buildOverlay(initial).directionPicker.previewRanges,
        buildPreviewRanges(map, tile, base),
    );
    handlers.onDirectionConfirm(direction);
    const deployed = controller.currentState();
    const unit = [...units.all(deployed)].find((candidate) => candidate.definition.id === "char_328_cammou");
    assert.ok(unit && hasRange(unit));
    const ref = units.ref(unit);
    controller.selectUnit(unitKeyForId(ref.id));
    const highlights = (battle) => controller.buildOverlay(battle).highlights;
    const expected = (tiles) => projectRangeTiles(map, tile, tiles, direction).map((position) => ({
        position, kind: "RANGE",
    }));
    assert.deepEqual(highlights(deployed), expected(base));

    const replacement = [[0, 0], [1, 0]];
    const changed = units.update(deployed, ref, setTiles(replacement));
    assert.deepEqual(highlights(changed), expected(replacement));
    assert.deepEqual(highlights(deployed), expected(base), "projecting new state must not alter historical range");
    const restored = units.update(changed, ref, setTiles(base));
    assert.deepEqual(highlights(restored), expected(base));

    const active = skills.activate(restored, skills.ref(ref.get(restored).skill), { requirement: 0, cost: 0 });
    assert.ok(active.value);
    const expanded = ref.get(active.state).range.tiles;
    assert.notDeepEqual(expanded, base);
    assert.deepEqual(highlights(active.state), expected(expanded), "mode changes replace the current range rather than stacking a static skill overlay");
    const finished = skills.finish(active.state, active.value);
    assert.deepEqual(highlights(finished), expected(base));
    assert.deepEqual(highlights(active.state), expected(expanded), "historical mode keeps its own current range");
});

test("SandboxController draws an explicit Makeup Machine effect preview but no invented range for a range-less device", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { hasRangeDefinition, hasRange } = await import("arkbattle/core/unit/capability/range/index.js");
    const { create: createCard } = await import("arkbattle/content/operators/common/card.js");
    const { buildPreviewRanges, projectRangeTiles, unitKeyForId } = await import("arkbattle-web/integration");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const baseScenario = createSandboxScenario({ squadSeed: 20261129, pinnedIds: ["char_484_robrta"] });
    const scenario = {
        ...baseScenario,
        createInitialState() {
            const state = baseScenario.createInitialState();
            const crate = [...units.all(state)].find((unit) => unit.definition.id === "trap_1105_accrate");
            assert.ok(crate && !hasRangeDefinition(crate.definition));
            // The production scenario places this device initially; a card fixture also exercises its deployment preview.
            const initialized = cards.initialize(state, {
                definition: createCard({ cost: 0, redeployTime: 0, placement: "MELEE" }),
                unitDefinition: crate.definition,
            });
            return cards.add(initialized.state, initialized.value);
        },
    };
    const controller = new SandboxController(scenario, () => {});
    controller.togglePause();
    const handlers = controller.buildInteractionHandlers();
    const startPreview = (id, tile) => {
        const entry = controller.readUiSnapshot().deck.find((candidate) => candidate.unitDefId === id);
        assert.ok(entry);
        const state = controller.currentState();
        assert.ok(cards.positions(state, entry.ref).some(([x, y]) => x === tile[0] && y === tile[1]));
        controller.beginCardDrag(entry, 0, 0, 1);
        handlers.onDrop(tile);
        return controller.buildOverlay(state).directionPicker.previewRanges;
    };
    assert.deepEqual(startPreview("trap_1105_accrate", [6, 4]), {
        UP: [], RIGHT: [], DOWN: [], LEFT: [],
    });
    handlers.onDirectionCancel();
    startPreview("char_484_robrta", [4, 2]);
    handlers.onDirectionConfirm("RIGHT");
    const machineId = "token_10018_robrta_mach";
    const machine = [...cards.all(controller.currentState())].find((card) => card.unitDefinition.id === machineId);
    assert.ok(machine && !hasRangeDefinition(machine.unitDefinition));
    const effectRange = scenario.effectPreviewsByUnitDefId.get(machineId);
    assert.ok(effectRange.length > 0);
    const previewTile = cards.positions(controller.currentState(), cards.ref(machine))[0];
    assert.ok(previewTile);
    assert.deepEqual(
        startPreview(machineId, previewTile),
        buildPreviewRanges(controller.currentState().battlefield.map, previewTile, effectRange),
    );
    handlers.onDirectionConfirm("RIGHT");
    const deployed = controller.currentState();
    const machineUnit = [...units.all(deployed)].find((unit) => unit.definition.id === machineId);
    assert.ok(machineUnit && !hasRange(machineUnit));
    controller.selectUnit(unitKeyForId(machineUnit.ref.id));
    assert.deepEqual(
        controller.buildOverlay(deployed).highlights,
        projectRangeTiles(deployed.battlefield.map, previewTile, effectRange, "RIGHT").map((position) => ({
            position, kind: "RANGE",
        })),
    );
});

test("SandboxController clears stale unit selection on seek/fork and sandboxDataPlugin fails loudly when pinned tables are missing", async () => {
    const units = await import("arkbattle/core/unit/index.js");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { unitKeyForId } = await import("arkbattle-web/integration");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_237_gravel"],
    });
    const controller = new SandboxController(scenario, () => {});
    const initialUi = controller.readUiSnapshot();
    const melanthaCard = initialUi.deck.find((card) => card.unitDefId === "char_208_melan");
    const gravelCard = initialUi.deck.find((card) => card.unitDefId === "char_237_gravel");
    assert.ok(melanthaCard && gravelCard);

    // Branch A: deploy Melantha via controller interaction handlers and select her.
    controller.togglePause();
    const handlers = controller.buildInteractionHandlers();
    controller.beginCardDrag(melanthaCard, 0, 0, 1);
    handlers.onDrop([6, 4]);
    handlers.onDirectionConfirm("LEFT");

    const melanthaUnit = [...units.all(controller.currentState())].find(
        (unit) => unit.definition.id === "char_208_melan",
    );
    assert.ok(melanthaUnit !== undefined);
    const reusedNumericId = melanthaUnit.ref.id;
    controller.selectUnit(unitKeyForId(reusedNumericId));
    assert.equal(controller.readUiSnapshot().selectedUnit?.unit.definition.id, "char_208_melan");

    // Seek back to T0 and deploy Gravel instead (which reuses the exact numeric unit ID).
    controller.seek(0);
    assert.equal(controller.readUiSnapshot().selectedUnit, null);

    controller.beginCardDrag(gravelCard, 0, 0, 2);
    handlers.onDrop([6, 4]);
    handlers.onDirectionConfirm("LEFT");

    const gravelUnit = [...units.all(controller.currentState())].find(
        (unit) => unit.definition.id === "char_237_gravel",
    );
    assert.ok(gravelUnit !== undefined);
    assert.equal(gravelUnit.ref.id, reusedNumericId);
    assert.equal(
        controller.readUiSnapshot().selectedUnit,
        null,
        "selection must not re-attach to a different unit reusing the same numeric ID on a forked branch",
    );

    // Missing pinned game-data submodule must fail explicitly without falling back to another worktree.
    const emptyRepo = mkdtempSync(path.join(os.tmpdir(), "arkbattle-no-tables-"));
    try {
        const plugin = sandboxDataPlugin(emptyRepo);
        await assert.rejects(
            () => plugin.load("\0virtual:sandbox-data"),
            /submodule update --init/i,
        );
    } finally {
        rmSync(emptyRepo, { recursive: true, force: true });
    }
});
