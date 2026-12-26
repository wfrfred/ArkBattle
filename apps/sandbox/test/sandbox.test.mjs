import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { sandboxDataPlugin } from "../sandbox-data-plugin.mjs";
import { player, sandboxOptions, deploymentTiles, entranceTile, startPaused, loadSandbox } from "./sandbox-fixture.mjs";


test("BattleRunner replays uncommanded history, forks on every new command, accepts tick-boundary SP, and avoids pause-resume jump", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { resolveSpCost } = await import("arkbattle/core/unit/capability/skill/index.js");
    const { BattleRunner } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { selectUiSnapshot } = await loadSandbox("selectors.ts");

    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());

    const [melanthaTile, spareTile] = deploymentTiles(runner.currentState(), "char_208_melan");
    assert.ok(spareTile);
    const melanthaCard = [...cards.all(runner.currentState(), player(runner.currentState()))].find(
        (c) => c.unitDefinition.id === "char_208_melan",
    );
    assert.ok(melanthaCard !== undefined);
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(melanthaCard),
        tilePosition: melanthaTile,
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

    // The new intent forks even though Melantha's deployment left too little DP for Mudrock.
    const mudrockCard = [...cards.all(runner.currentState(), player(runner.currentState()))].find(
        (c) => c.unitDefinition.id === "char_311_mudrok",
    );
    assert.ok(mudrockCard !== undefined);
    const revBeforeDeploy = runner.timelineRevision();
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(mudrockCard),
        tilePosition: spareTile,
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

    // Advance until Melantha is 1 tick away from full SP (integer SP = cost - 1, timer remainingTicks = 1),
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
        const cost = resolveSpCost(runner.currentState(), m);
        if (m.skill.sp.value === cost - 1 && m.skill.sp.recovery?.remainingTicks === 1) {
            foundBoundary = true;
            break;
        }
        runner.stepOnce();
    }
    assert.ok(foundBoundary, "expected to reach 1 tick before Melantha SP reaches the skill cost");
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
    assert.ok(boundaryMelantha.skill.sp.value < resolveSpCost(runner.currentState(), boundaryMelantha));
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
    const { defineContentEvent, emitContentEvent } = await import("arkbattle/core/battle/index.js");
    const { BattleRunner, BattleProjection } = await import("arkbattle-web/integration");
    const { BoardPresentation } = await import("arkbattle-web");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");

    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const presentation = new BoardPresentation();
    const initial = runner.currentState();
    const projection = new BattleProjection(initial, presentation, {
        content: scenario.presentation,
        resolveLabel: scenario.resolveLabel,
    });
    const melanthaCard = cards.all(initial, player(initial)).find(card => card.unitDefinition.id === "char_208_melan");
    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(melanthaCard),
        tilePosition: entranceTile(initial),
        direction: "LEFT",
    });

    let lastFloats = [];
    let fatalHit;
    for (let i = 0; i < 420 && !fatalHit; i++) {
        const next = runner.stepOnce();
        projection.ingest(next);
        const frame = presentation.frame(1);
        presentation.acknowledge(frame);
        const removedUnits = new Set(
            next.events.filter((e) => e.type === "UNIT_REMOVED").map((e) => e.unit.ref),
        );
        fatalHit = next.events.find(
            (e) => e.type === "DAMAGE" && e.amount > 0 && removedUnits.has(e.target),
        );
        if (fatalHit) {
            assert.ok(frame.floatingEvents.some((item) =>
                !lastFloats.some((prev) => prev.id === item.id) &&
                item.tone === fatalHit.damageType && item.text.startsWith("-") &&
                item.position.every((value, axis) => value === fatalHit.position[axis])
            ), "fatal damage must display a new number at the hit position");
            assert.ok(frame.bursts.some((burst) => burst.target?.key === `unit:${fatalHit.target.id}`));
            assert.deepEqual(presentation.frame(1).bursts, []);
        }
        lastFloats = frame.floatingEvents;
    }
    assert.ok(fatalHit, "expected at least one lethal hit");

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
                target: melantha.ref,
                position: melantha.position,
                cancelReason: null,
                damageType: "PHYSICAL",
                amount: 0,
                tick: curr.tick,
            },
        ],
    };
    const withUnknownContent = emitContentEvent(zeroEventState, defineContentEvent("test/unknown"), {});
    for (const input of [zeroEventState, withUnknownContent]) {
        projection.reset(curr);
        const settled = { ...input, tick: curr.tick + 1 };
        projection.ingest(settled);
        projection.ingest(settled);
        const scene = presentation.frame(0.5);
        assert.equal(scene.tick, settled.tick);
        assert.equal(scene.alpha, 0.5);
        assert.deepEqual(scene.floatingEvents.map((item) => item.text), ["0"]);
        assert.deepEqual(scene.bursts, []);
        const view = scene.units.find((unit) => unit.id === melantha.ref.id);
        assert.ok(view.hitFlash > 0);
        assert.equal(view.deployDirection, "LEFT");
        assert.equal(view.visualKind, "OPERATOR");
        assert.equal(view.occupancySlot, "OCCUPANT");
        assert.ok(view.horizontalFacing === "LEFT" || view.horizontalFacing === "RIGHT");

        projection.reset(settled);
        const afterReset = presentation.frame(1);
        assert.deepEqual(afterReset.floatingEvents, []);
        assert.equal(afterReset.units.find((unit) => unit.id === melantha.ref.id).hitFlash, 0);
    }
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
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { selectUiSnapshot } = await loadSandbox("selectors.ts");

    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());

    const { modify } = await import("arkbattle/core/battle/deployment/dp/index.js");
    const findTarget = state => units.all(state).find(u => u.side?.value === "ENEMY" && blockable.hasBlockable(u));
    while (runner.currentState().tick < 420 && !findTarget(runner.currentState())) runner.stepOnce();
    let state = modify(runner.currentState(), player(runner.currentState()), 99);
    const melanthaCard = [...cards.all(state, player(state))].find((c) => c.unitDefinition.id === "char_208_melan");
    const mudrockCard = [...cards.all(state, player(state))].find((c) => c.unitDefinition.id === "char_311_mudrok");
    assert.ok(melanthaCard && mudrockCard);

    state = cards.deploy(state, {
        card: cards.ref(melanthaCard),
        tilePosition: deploymentTiles(state, "char_208_melan")[0],
        direction: "LEFT",
        quote: null,
    });
    const mudrockTile = deploymentTiles(state, "char_311_mudrok")[0];
    state = cards.deploy(state, {
        card: cards.ref(mudrockCard),
        tilePosition: mudrockTile,
        direction: "RIGHT",
        quote: null,
    });

    const melanthaUnit = [...units.all(state)].find((u) => u.definition.id === "char_208_melan");
    const mudrockUnit = [...units.all(state)].find((u) => u.definition.id === "char_311_mudrok");
    const target = findTarget(state);
    assert.ok(melanthaUnit && mudrockUnit && target);

    const melantha = units.ref(melanthaUnit);
    const projectMelantha = () => projectBattleSnapshot(state, scenario.resolveLabel, scenario.presentation).units.find(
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
        const applied = epDamage.deal(state, request);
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

    state = units.update(state, units.ref(target), presence.appear(mudrockTile));
    state = blocking.acquire(state, units.ref(mudrockUnit), units.ref(target));
    state = units.update(
        state,
        units.ref(target),
        blockable.setVolumeContribution({
            id: "test/heavy",
            group: null,
            value: 1,
        }),
    );

    const snapshot = projectBattleSnapshot(state, scenario.resolveLabel, scenario.presentation);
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

test("projection reports real SP, activation eligibility, and live skill durations", async () => {
    const { step } = await import("arkbattle/core/battle/index.js");
    const { Hooks } = await import("arkbattle/core/hook.js");
    const units = await import("arkbattle/core/unit/index.js");
    const skills = await import("arkbattle/core/unit/capability/skill/index.js");
    const { BattleProjection, BattleRunner, projectBattleSnapshot, unitKeyForId } = await import("arkbattle-web/integration");
    const { selectUiSnapshot } = await loadSandbox("selectors.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario(sandboxOptions);
    let state = scenario.createInitialState();
    const attribute = (value) => ({ default: value, min: 0, max: null });
    const { setOwnership } = await import("arkbattle/core/unit/capability/classification/index.js");
    const spawn = (id, definition) => {
        const initialized = units.initialize(state, {
            definition: { id, hooks: Hooks.empty(), ownership: {}, side: { value: "ALLY" }, ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, setOwnership(initialized.value, player(state)));
        return units.ref(initialized.value);
    };
    const skillDefinition = (id, duration, options = {}) => ({
        definition: {
            id, sp: null, initialize: (battle) => ({ state: battle, value: {} }),
            ...options,
            activation: {
                trigger: "MANUAL", startup: null, ignoreRestrictions: [],
                initialize: () => ({ state: {}, duration }),
                ...options.activation,
            },
        },
    });
    const { create: createOpening } = await import("arkbattle/content/common/actions/startup.js");
    const opening = createOpening("hud/startup", 4);
    const chargedSp = {
        initial: 10, cost: { default: 5, min: 1, max: null }, maxCharges: 2,
        recovery: { type: "NONE" }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1),
    };
    const opener = spawn("hud/opener", {
        action: {
            speed: attribute(100), interval: attribute(1), engagementAttack: null,
            definitions: [opening], select: battle => ({ state: battle, value: [] }),
        },
        skill: skillDefinition("hud/opener-skill", { type: "TIME", durationTicks: 60 }, {
            sp: chargedSp,
            activation: { startup: opening.id },
        }),
    });
    const noSkill = spawn("hud/boss", {
        side: { value: "ENEMY" }, rank: { value: "BOSS" }, tags: { groups: [], filters: [] },
    });
    const time = spawn("hud/time", { skill: skillDefinition("hud/time-skill", { type: "TIME", durationTicks: 60 }, {
        sp: chargedSp,
        initialize: (battle) => ({ state: battle, value: { eligible: false } }),
        activation: { accepts: (_battle, _host, self) => self.state.eligible },
    }) });
    const passive = spawn("hud/passive", { skill: skillDefinition("hud/passive-skill", { type: "INFINITE" }, {
        activation: { trigger: "PASSIVE" },
    }) });
    const ammo = spawn("hud/ammo", { skill: skillDefinition("hud/ammo-skill", { type: "AMMO", amount: 4 }) });
    const read = (ref) => projectBattleSnapshot(state, scenario.resolveLabel, scenario.presentation).units.find((unit) => unit.id === ref.id);
    assert.equal(read(noSkill).skill, null);
    assert.equal(read(noSkill).rank, "BOSS");
    assert.equal(read(time).rank, null);
    assert.deepEqual(read(time).skill, {
        sp: { current: 10, max: 10, cost: 5 },
        activation: null, startup: false, canActivate: false, trigger: "MANUAL",
    });
    assert.deepEqual(read(passive).skill, {
        sp: null, activation: { type: "INFINITE" }, startup: false, canActivate: false, trigger: "PASSIVE",
    });
    assert.deepEqual(read(ammo).skill, {
        sp: null, activation: null, startup: false, canActivate: true, trigger: "MANUAL",
    });
    const selectedSkill = ref => selectUiSnapshot(
        new BattleRunner(state), scenario, unitKeyForId(ref.id), null, null,
    ).selectedUnit.skill;
    assert.equal(selectedSkill(passive).sp, null);
    assert.equal(selectedSkill(passive).trigger, "PASSIVE");
    assert.deepEqual(selectedSkill(time).sp, { current: 10, max: 10, cost: 5 });
    assert.equal(selectedSkill(time).trigger, "MANUAL");

    state = skills.request(state, opener.get(state).skill.ref).state;
    assert.deepEqual(read(opener).skill, {
        sp: { current: 10, max: 10, cost: 5 },
        activation: null, startup: true, canActivate: false, trigger: "MANUAL",
    });
    assert.equal(selectedSkill(opener).startup, true);
    assert.equal(selectedSkill(opener).active, false);
    assert.equal(selectedSkill(opener).canActivate, false);

    for (const trigger of ["AUTO", "CONTENT"]) {
        const source = spawn(`hud/${trigger}`, { skill: skillDefinition(`hud/${trigger}-skill`, { type: "INFINITE" }, {
            activation: { trigger },
        }) });
        assert.deepEqual(read(source).skill, { sp: null, activation: null, startup: false, canActivate: true, trigger: "AUTO" });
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
        sp: { current: 5, max: 10, cost: 5 },
        activation: { type: "TIME", remainingTicks: 60, totalTicks: 60 },
        startup: false, canActivate: false, trigger: "MANUAL",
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

    const enemy = spawn("hud/enemy", {
        side: { value: "ENEMY" },
        skill: skillDefinition("hud/enemy-skill", { type: "TIME", durationTicks: 30 }),
    });
    const before = state;
    const { BoardPresentation } = await import("arkbattle-web");
    const presentation = new BoardPresentation();
    const cast = {
        binding: {
            clips: { cast: { name: "enemy-cast", speed: 1, loop: false } },
            poses: { modes: {} },
            animations: { modes: {}, skills: { "hud/enemy-skill": { cast: [{ body: "cast" }] } } },
            transitions: {},
        },
        duration: () => 1,
    };
    const projection = new BattleProjection(before, presentation, {
        content: scenario.presentation,
        resolveAnimation: (id) => id === "hud/enemy" ? cast : undefined,
    });
    const activatedEnemy = skills.activate({ ...before, events: [] }, enemy.get(before).skill.ref, null);
    assert.ok(activatedEnemy.value);
    state = { ...activatedEnemy.state, tick: before.tick + 1 };
    projection.ingest(state);
    const scene = presentation.frame(1);
    const enemyView = scene.units.find((unit) => unit.id === enemy.id);
    assert.equal(enemyView.skill.activation.type, "TIME");
    assert.equal(enemyView.clip.name, "enemy-cast");
    assert.equal(scene.floatingEvents.some((item) => item.tone === "SKILL"), false);
    assert.equal(selectedSkill(enemy), null);
});

test("projection classifies effects by definition ID, merges shield presence, and reads live barrier amounts", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { deployUnit } = await import("arkbattle/core/battle/deployment/deck/card/operations.js");
    const { modify } = await import("arkbattle/core/battle/deployment/dp/index.js");
    const effects = await import("arkbattle/core/effect/index.js");
    const { bind, stun, applyColdForEnemy, applyColdForAlly } = await import("arkbattle/core/effects/abnormal/index.js");
    const { coldImmunity, frozenImmunity } = await import("arkbattle/core/effects/abnormal/index.js");
    const { barrier } = await import("arkbattle/core/effects/protection/index.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");

    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_311_mudrok", "char_484_robrta"],
    });
    let state = scenario.createInitialState();
    state = modify(state, player(state), 99);
    const deploy = (id, tilePosition) => {
        const card = cards.all(state, player(state)).find((entry) => entry.unitDefinition.id === id);
        assert.ok(card);
        const result = deployUnit(state, {
            card: cards.ref(card), tilePosition, direction: "RIGHT", quote: null,
        });
        assert.ok(result.value);
        state = result.state;
        return result.value;
    };
    const tiles = deploymentTiles(state, "char_311_mudrok");
    const [x, y] = tiles.find(([col, row]) => tiles.some(([c, r]) => c === col - 1 && r === row));
    const mudrock = deploy("char_311_mudrok", [x, y]);
    const roberta = deploy("char_484_robrta", deploymentTiles(state, "char_484_robrta").at(-1));
    const machine = deploy("token_10018_robrta_mach", [x - 1, y]);

    const mudrockShield = effects.forHost(state, mudrock).find((effect) => effect.definition.id === "mudrock/shield");
    const machineShield = effects.forHost(state, mudrock).find((effect) => effect.definition.id === "roberta/machine-shield");
    assert.ok(mudrockShield?.state.layers > 0);
    assert.equal(machineShield?.source, machine);

    const initial = { source: null, scopes: [], resistable: false, durable: false, expiration: { type: "INFINITE" }, enabled: true };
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

    const snapshot = () => projectBattleSnapshot(state, scenario.resolveLabel, scenario.presentation);
    const readStatuses = (definitionId = "char_311_mudrok") => snapshot().units.find(
        (unit) => unit.definitionId === definitionId,
    ).statuses;
    const loop = () => snapshot().units.find(unit => unit.id === mudrock.id).loopEffects;
    assert.deepEqual(loop(), ["mudrok_buff_0" + mudrockShield.state.layers + "_start"]);
    const statuses = readStatuses();
    assert.equal(statuses.filter((status) => status.kind === "STUN").length, 1);
    assert.equal(statuses.some((status) => status.kind === "BIND"), false);
    assert.deepEqual(statuses.filter((status) => status.kind === "SHIELD"), [{ kind: "SHIELD" }]);
    assert.deepEqual(statuses.filter((status) => status.kind === "BARRIER"), [
        { kind: "BARRIER", amount: 18 },
    ]);

    state = effects.setState(state, effects.ref(mudrockShield), { ...mudrockShield.state, layers: 0 });
    assert.equal(loop(), undefined);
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
    assert.equal(readStatuses().some(status => status.kind === "COLD"), true,
        "cold immunity suppresses the speed penalty but preserves the cold effect");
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

test("a shooting platform changes combat placement without rendering a second highland underneath it", async () => {
    const { get: getTile } = await import("arkbattle/core/battlefield/map/map.js");
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        mapId: "m03",
        squad: ["char_208_melan", "char_258_podego"],
    });
    const battle = scenario.createInitialState();
    const snapshot = projectBattleSnapshot(battle, scenario.resolveLabel, scenario.presentation);
    const platform = snapshot.units.find(unit => unit.occupancySlot === "SUPPORT");
    assert.ok(platform?.tile);
    const position = platform.tile;
    const tile = getTile(battle.battlefield.map, position);
    assert.equal(tile.definition.initial.elevation, "LOWLAND");
    assert.equal(tile.state.elevation, "HIGHLAND");
    assert.equal(tile.state.placement, "RANGED");

    const ground = snapshot.map.tiles.find((tile) => tile.col === position[0] && tile.row === position[1]);
    assert.equal(ground.elevation, "LOWLAND");
    assert.equal(ground.placement, "RANGED");

    const available = [...cards.all(battle, player(battle))];
    const melee = available.find((card) => card.unitDefinition.id === "char_208_melan");
    const ranged = available.find((card) => card.unitDefinition.id === "char_258_podego");
    const permitsPlatform = (card) => cards.positions(battle, cards.ref(card))
        .some(([col, row]) => col === position[0] && row === position[1]);
    assert.equal(permitsPlatform(melee), false);
    assert.equal(permitsPlatform(ranged), true);
});

test("sandbox restart returns to the same preview and reroll preserves the selected squad", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({
        seed: 21, mapId: "m03", squad: ["char_237_gravel"],
    });
    const controller = new SandboxController(scenario, () => {});
    const preview = () => {
        const state = controller.currentState();
        return {
            seed: state.execution.rngState,
            cards: controller.readUiSnapshot().deck.map(card => card.unitDefId),
            spawns: state.schedule.definition.waves[0].fragments[0].entries.map(
                entry => [entry.atTick, entry.definition.id],
            ),
        };
    };
    const before = preview();
    controller.stepOnce();
    controller.reset();
    assert.equal(controller.readUiSnapshot().tick, 0);
    assert.ok(controller.readUiSnapshot().paused);
    assert.deepEqual(preview(), before);

    const next = await createSandboxScenario({ ...scenario.options, seed: 22 });
    controller.reset(next);
    assert.equal(next.plan.map.id, "m03");
    assert.ok(preview().cards.includes("char_237_gravel"));
    assert.deepEqual(preview().cards, before.cards);
});

test("reference waves rebalance only matching slots and convert absolute times to ticks", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const ground = (await createSandboxScenario({
        ...sandboxOptions, templateId: "h01", groupId: "enemy_1329_cbshld",
    })).plan;
    assert.deepEqual(ground.rows.map(row => row.count), [4, 4, 3, 2, 4, 4, 5, 1]);
    assert.deepEqual(ground.entries.slice(0, 4).map(entry => entry.atTick), [60, 128, 195, 263]);

    const flying = (await createSandboxScenario(sandboxOptions)).plan;
    assert.deepEqual(flying.entries.map(entry => [entry.definition.id, entry.mode]), [
        ["enemy_1007_slime", "WALK"], ["enemy_1007_slime", "WALK"],
        ["enemy_10083_hlbird", "FLY"], ["enemy_10083_hlbird", "FLY"],
    ]);
});

test("editing a row locks the wave, preserves its neighbors and respects row order on ties", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { templateId, groupId } = sandboxOptions;
    const [ground, flying] = (await createSandboxScenario(sandboxOptions)).plan.rows;
    const rows = [ground, { ...flying, count: 1, time: ground.time }];
    const custom = { templateId, groupId, rows };
    const edited = await createSandboxScenario({ seed: 7, mapId: "m04", custom });
    assert.deepEqual(edited.plan.entries.map(entry => [entry.atTick, entry.mode]), [
        [90, "WALK"], [90, "FLY"], [240, "WALK"],
    ]);
    const rerolled = await createSandboxScenario({ ...edited.options, seed: 8 });
    assert.deepEqual(rerolled.plan.rows, rows);
    await assert.rejects(() => createSandboxScenario({
        custom: { ...custom, rows: [ground, { ...flying, routeIndex: ground.routeIndex }] },
    }), /第 2 组.*飞行路线/);
});

test("a custom wave loads a lantern variant with its summon without listing the summon", async () => {
    const { createSandboxScenario, previewScenario } = await loadSandbox("scenario.ts");
    const { enemies } = await loadSandbox("waves.ts");
    const { step } = await import("arkbattle/core/battle/index.js");
    const { all, remove } = await import("arkbattle/core/unit/index.js");
    const { templateId, groupId } = sandboxOptions;
    const [ground] = previewScenario(sandboxOptions, []).rows;
    const row = { ...ground, enemyId: "enemy_1209_sfden_2", count: 1, time: 0 };
    const scenario = await createSandboxScenario({
        ...sandboxOptions, squad: [], custom: { templateId, groupId, rows: [row] },
    });
    let battle = step(scenario.createInitialState(), []);
    const lantern = all(battle).find(unit => unit.definition.id === row.enemyId);
    battle = remove(battle, lantern.ref, { reason: "DEATH", killer: null });
    for (let i = 0; i < 24; i++) battle = step(battle, []);
    assert.ok(all(battle).some(unit => unit.definition.id === "enemy_1210_msfden_2"));
    assert.equal(enemies.has("enemy_1210_msfden_2"), false);
});

test("allied support starts on the player's side without entering the wave or its kill count", async () => {
    const { step } = await import("arkbattle/core/battle/index.js");
    const { projectBattleSnapshot } = await import("arkbattle-web/integration");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { enemies } = await loadSandbox("waves.ts");
    const allyId = "enemy_9025_aclts";
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [], allyId });
    let state = scenario.createInitialState();
    const support = (battle) => projectBattleSnapshot(battle, scenario.resolveLabel, scenario.presentation)
        .units.find(unit => unit.definitionId === allyId);
    assert.equal(enemies.has(allyId), false);
    assert.equal(support(state).side, "ALLY");
    const { all } = await import("arkbattle/core/unit/index.js");
    const ally = all(state).find(unit => unit.definition.id === allyId);
    assert.equal(ally.ownership.deployment, player(state));
    for (let i = 0; i < 240; i++) state = step(state, []);
    assert.equal(support(state), undefined);
    assert.equal(state.statistics.killed, 0);
});

test("the sandbox accepts a single selected operator and more than twelve without padding or truncation", async () => {
    const { catalog } = await loadSandbox("operators.ts");
    const { createSandboxScenario, randomSquad } = await loadSandbox("scenario.ts");
    assert.deepEqual(randomSquad(101), randomSquad(101));
    const squad = catalog.slice(0, 13).map(entry => entry.id);
    const many = await createSandboxScenario({ ...sandboxOptions, squad });
    assert.deepEqual(many.plan.squad.map(entry => entry.id), squad);
    const single = await createSandboxScenario({ ...sandboxOptions, squad: ["char_1037_amiya3"] });
    assert.deepEqual(single.plan.squad.map(entry => entry.id), ["char_1037_amiya3"]);
});

test("roster editing keeps skill and module choices within progression limits", async () => {
    const { catalog } = await loadSandbox("operators.ts");
    const { adjust } = await loadSandbox("roster-options.ts");
    const mudrock = catalog.find(item => item.id === "char_311_mudrok");
    const preset = {
        ...mudrock.initial, skillIndex: 1, skillLevel: 10,
        module: { id: "uniequip_002_mudrok", level: 3 },
    };
    const recruit = adjust(mudrock, { ...preset, elite: 0, level: 50 }).selection;
    assert.deepEqual([recruit.skillIndex, recruit.skillLevel, recruit.module], [0, 4, null]);
    assert.equal(adjust(mudrock, { ...preset, trust: 0 }).selection.module.level, 1);
});

test("a selected module contributes its roster effect after terrain without modifying the preset", async () => {
    const { all, forHost } = await import("arkbattle/core/effect/index.js");
    const { catalog } = await loadSandbox("operators.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const original = catalog.find(item => item.id === "char_180_amgoat").initial;
    async function initialEffects(entry) {
        const scenario = await createSandboxScenario({ ...sandboxOptions, mapId: "m04", squad: [entry] });
        const state = scenario.createInitialState();
        const ids = effects => effects.map(effect => effect.definition.id).toArray();
        assert.deepEqual(ids(forHost(state, null)), ["terrain/infection/controller"]);
        const roster = ids(forHost(state, player(state)));
        assert.deepEqual(ids(all(state).filter(effect => effect.ref.host === null || effect.ref.host === player(state))), ["terrain/infection/controller", ...roster]);
        return roster;
    }
    assert.deepEqual(await initialEffects({
        ...original, module: { id: "uniequip_002_amgoat", level: 3 },
    }), ["eyjafjalla/flame-breath"]);
    assert.deepEqual(await initialEffects(original), []);
});

test("SandboxController scans legal positions only for the dragged card at each tick", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const draggedId = "char_208_melan";
    const otherId = "char_237_gravel";
    let firstTile, secondTile;
    const checks = [];
    const baseScenario = await createSandboxScenario({ ...sandboxOptions, squad: [draggedId, otherId] });
    const scenario = {
        ...baseScenario,
        createInitialState() {
            let state = baseScenario.createInitialState();
            [firstTile, secondTile] = deploymentTiles(state, draggedId);
            assert.ok(secondTile);
            for (const id of [draggedId, otherId]) {
                const card = cards.all(state, player(state)).find((entry) => entry.unitDefinition.id === id);
                assert.ok(card);
                state = cards.setDeploymentRestriction(state, cards.ref(card), {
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
    controller.togglePause();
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
    const dropChecks = checks.splice(0);
    const choices = cards.directions(controller.currentState(), card.ref, secondTile);
    assert.deepEqual(dropChecks, checks.splice(0), "drop queries all directions on just the requested tile");
    const picker = controller.buildOverlay(controller.currentState()).directionPicker;
    assert.deepEqual(picker.tile, secondTile);
    assert.ok(choices.includes(null));
    assert.deepEqual(picker.allowedDirections, choices.filter((direction) => direction !== null));
    handlers.onDirectionCancel();
    controller.stepOnce();
    assert.equal(controller.buildOverlay(controller.currentState()).directionPicker, null);
    assert.deepEqual(checks, []);
});

test("hand drag follows the live deployment even while cooling down and unaffordable", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const deck = await import("arkbattle/core/battle/deployment/deck/index.js");
    const dp = await import("arkbattle/core/battle/deployment/dp/index.js");
    const { HandCard } = await loadSandbox("App.tsx");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const id = "char_208_melan";
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [id] });
    let tile, invalidTile;
    const played = [];
    const controller = new SandboxController({
        ...scenario,
        createInitialState() {
            let state = scenario.createInitialState();
            [tile, invalidTile] = deploymentTiles(state, id);
            assert.ok(invalidTile);
            state = dp.modify(state, player(state), -99);
            const card = cards.all(state, player(state)).find((entry) => entry.unitDefinition.id === id);
            state = deck.replace(state, cards.supply.setCooldown(card, 60));
            return cards.setDeploymentContribution(state, cards.ref(card), "test/picker", 1, {
                canDeploy(battle, { tilePosition: [x, y], direction }) {
                    return x === tile[0] && y === tile[1] && direction === ["RIGHT", "LEFT", null][battle.tick];
                },
                deploy(battle, request) {
                    played.push(request.direction);
                    return battle;
                },
            });
        },
    }, () => {});
    startPaused(controller);
    const handlers = controller.buildInteractionHandlers();
    const picker = () => controller.buildOverlay(controller.currentState()).directionPicker;
    const drop = (target = tile) => {
        const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === id);
        assert.ok(!card.affordable && card.cost > 0 && !card.ready && card.cooldownSeconds > 0);
        const view = HandCard({ card, entry: undefined, order: 0, manual: true, active: false, controller });
        view.props.onPointerDown({ button: 0, clientX: 0, clientY: 0, pointerId: 1, preventDefault() {} });
        assert.equal(controller.readUiSnapshot().draggingCardRef, card.ref);
        handlers.onDrop(target);
    };

    drop(invalidTile);
    assert.equal(picker(), null);
    assert.equal(controller.currentState().tick, 0, "a rejected drop cannot submit a command");
    drop();
    assert.deepEqual(picker().allowedDirections, ["RIGHT"]);
    handlers.onSelectUnit(null); // Escape before the stage has rendered the new picker.
    assert.equal(picker(), null);
    drop();
    handlers.onDirectionHover("RIGHT");
    assert.equal(picker().direction, "RIGHT");
    controller.stepOnce();
    assert.deepEqual(picker().allowedDirections, ["LEFT"]);
    assert.equal(picker().direction, null);
    handlers.onDirectionConfirm("RIGHT");
    assert.equal(controller.currentState().tick, 1, "a stale release cannot submit a command");

    drop();
    controller.stepOnce();
    assert.equal(picker(), null, "losing all arrows cancels even if null is now legal");
    assert.deepEqual(played, []);
    drop();
    assert.equal(picker(), null);
    assert.deepEqual(played, [null]);
    assert.equal(controller.currentState().tick, 3, "a paused drop settles exactly one command tick");
});

test("SandboxController previews the card's base range and projects the selected unit's current range through changes and skill activation", async () => {
    const units = await import("arkbattle/core/unit/index.js");
    const skills = await import("arkbattle/core/unit/capability/skill/index.js");
    const { setTiles, hasRange, setForwardExtendContribution, removeForwardExtendContribution } = await import("arkbattle/core/unit/capability/range/index.js");
    const { create: modifier } = await import("arkbattle/core/common/modifier.js");
    const { buildPreviewRanges, projectRangeTiles, unitKeyForId } = await import("arkbattle-web/integration");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: ["char_328_cammou"] });
    const controller = new SandboxController(scenario, () => {});
    const card = controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === "char_328_cammou");
    assert.ok(card);
    const initial = controller.currentState();
    const map = initial.battlefield.map;
    const base = card.ref.get(initial).unitDefinition.range.tiles;
    const tile = deploymentTiles(initial, card.unitDefId).find(([col]) => col >= 2);
    assert.ok(tile);
    const direction = "LEFT";
    startPaused(controller);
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
    const extended = units.update(changed, ref, setForwardExtendContribution({
        id: "test/forward-range", group: null, value: [modifier({ addition: 1 })],
    }));
    assert.deepEqual(ref.get(extended).range.tiles, replacement);
    assert.deepEqual(highlights(extended), expected([[0, 0], [1, 0], [2, 0]]));
    assert.deepEqual(highlights(changed), expected(replacement), "extension does not mutate the historical base");
    const restored = units.update(extended, ref, units.compose(
        removeForwardExtendContribution("test/forward-range"), setTiles(base),
    ));
    assert.deepEqual(highlights(restored), expected(base));

    const active = skills.activate(restored, skills.ref(ref.get(restored).skill), { cost: 0 });
    assert.ok(active.value);
    const expanded = ref.get(active.state).range.tiles;
    assert.notDeepEqual(expanded, base);
    assert.deepEqual(highlights(active.state), expected(expanded), "mode changes replace the current range rather than stacking a static skill overlay");
    const finished = skills.finish(active.state, active.value);
    assert.deepEqual(highlights(finished), expected(base));
    assert.deepEqual(highlights(active.state), expected(expanded), "historical mode keeps its own current range");

    const { modify } = await import("arkbattle/core/battle/deployment/dp/index.js");
    const mudrockScenario = await createSandboxScenario({ ...sandboxOptions, squad: ["char_311_mudrok"] });
    const mudrockController = new SandboxController({
        ...mudrockScenario,
        createInitialState() {
            const state = mudrockScenario.createInitialState();
            return modify(state, player(state), 99);
        },
    }, () => {});
    const mudrockTile = deploymentTiles(mudrockController.currentState(), "char_311_mudrok")[0];
    const mudrockCard = mudrockController.readUiSnapshot().deck.find(entry => entry.unitDefId === "char_311_mudrok");
    assert.ok(mudrockCard);
    startPaused(mudrockController);
    const mudrockHandlers = mudrockController.buildInteractionHandlers();
    mudrockController.beginCardDrag(mudrockCard, 0, 0, 1);
    mudrockHandlers.onDrop(mudrockTile);
    mudrockHandlers.onDirectionConfirm(direction);
    const mudrockDeployed = mudrockController.currentState();
    const mudrock = units.all(mudrockDeployed).find(candidate => candidate.definition.id === "char_311_mudrok");
    assert.ok(mudrock);
    mudrockController.selectUnit(unitKeyForId(mudrock.ref.id));
    const skillHighlights = battle => mudrockController.buildOverlay(battle).highlights.filter(highlight => highlight.kind === "RANGE_SKILL");
    assert.deepEqual(skillHighlights(mudrockDeployed), []);
    const skillTiles = projectRangeTiles(
        mudrockDeployed.battlefield.map, mudrockTile, mudrockScenario.skillPreviewsByUnitDefId.get("char_311_mudrok"), direction,
    );
    assert.ok(skillTiles.length > 0);
    const { Hooks } = await import("arkbattle/core/hook.js");
    const attribute = value => ({ default: value, min: 0, max: null });
    const target = units.initialize(mudrockDeployed, {
        definition: {
            id: "skill-preview-target", hooks: Hooks.empty(),
            side: { value: "ENEMY" }, layer: { type: "GROUND" },
            targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
            vitality: {
                maxHp: attribute(1000), defense: attribute(0), resistance: attribute(0),
                recoverySpeed: attribute(0), recoveryRatio: attribute(0),
            },
            hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
        position: skillTiles[0], hooks: Hooks.empty(), initial: {},
    });
    const withTarget = units.add(target.state, target.value);
    const mudrockActive = skills.activate(withTarget, mudrock.skill.ref, { cost: 0 });
    assert.ok(mudrockActive.value);
    assert.deepEqual(skillHighlights(mudrockActive.state), skillTiles.map(position => ({ position, kind: "RANGE_SKILL" })));
    assert.deepEqual(skillHighlights(skills.finish(mudrockActive.state, mudrockActive.value)), []);
});

test("SandboxController previews device ranges and hides the stocked Makeup Machine when Roberta retreats", async () => {
    const cards = await import("arkbattle/core/battle/deployment/deck/card/index.js");
    const units = await import("arkbattle/core/unit/index.js");
    const { hasRangeDefinition, hasRange } = await import("arkbattle/core/unit/capability/range/index.js");
    const { create: createCard } = await import("arkbattle/content/operators/common/card.js");
    const { buildPreviewRanges, projectRangeTiles, unitKeyForId } = await import("arkbattle-web/integration");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const baseScenario = await createSandboxScenario({
        ...sandboxOptions, mapId: "m03", squad: ["char_484_robrta"],
    });
    let deviceId;
    const scenario = {
        ...baseScenario,
        createInitialState() {
            const state = baseScenario.createInitialState();
            const device = units.all(state).find(({ definition }) =>
                definition.profession?.base === "TRAP" && definition.occupancy?.slot === "OCCUPANT"
                && !hasRangeDefinition(definition),
            );
            assert.ok(device);
            deviceId = device.definition.id;
            const initialized = cards.initialize(state, player(state), {
                definition: createCard({ cost: 0, redeployTime: 0, placement: "MELEE" }),
                unitDefinition: { ...device.definition, ownership: {} },
            });
            return cards.add(initialized.state, initialized.value);
        },
    };
    const controller = new SandboxController(scenario, () => {});
    startPaused(controller);
    const handlers = controller.buildInteractionHandlers();
    const handCard = (id) => controller.readUiSnapshot().deck.find((entry) => entry.unitDefId === id);
    const previewPosition = id => deploymentTiles(controller.currentState(), id)[0];
    const startPreview = (entry, tile) => {
        assert.ok(entry);
        controller.beginCardDrag(entry, 0, 0, 1);
        handlers.onDrop(tile);
        return controller.buildOverlay(controller.currentState()).directionPicker.previewRanges;
    };
    assert.deepEqual(startPreview(handCard(deviceId), previewPosition(deviceId)), {
        UP: [], RIGHT: [], DOWN: [], LEFT: [],
    });
    handlers.onDirectionCancel();
    const machineId = "token_10018_robrta_mach";
    const opening = controller.currentState();
    const machineCard = cards.all(opening, player(opening)).find(card => card.unitDefinition.id === machineId);
    assert.equal(handCard(machineId), undefined);
    const roberta = handCard("char_484_robrta");
    startPreview(roberta, previewPosition(roberta.unitDefId));
    handlers.onDirectionConfirm("RIGHT");
    const machine = handCard(machineId);
    assert.equal(machine.ref, machineCard.ref);
    assert.equal(machine.label, scenario.resolveLabel(machineId));
    assert.ok(!hasRangeDefinition(machine.ref.get(controller.currentState()).unitDefinition));
    const effectRange = scenario.effectPreviewsByUnitDefId.get(machineId);
    assert.ok(effectRange.length > 0);
    const previewTile = previewPosition(machineId);
    const { previewScene } = await loadSandbox("preview.ts");
    const state = controller.currentState();
    const preview = previewScene(
        controller.presentation.frame(1, {
            ...controller.buildOverlay(state),
            dragGhost: { tile: previewTile, label: machine.label, side: "ALLY", valid: true, worldPosition: null },
        }),
        state, [], scenario.resolveLabel,
        { definition: machine.ref.get(state).unitDefinition, direction: "RIGHT", moving: null },
        scenario.presentation,
    );
    assert.equal(preview.units.find((unit) => unit.preview === "GHOST").visualKind, "SUMMON");
    assert.deepEqual(
        startPreview(machine, previewTile),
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

    const stock = machine.ref.get(deployed).supply.stock;
    assert.ok(stock > 0);
    controller.selectUnit(unitKeyForId(roberta.ref.get(deployed).units[0].id));
    controller.retreatSelected();
    assert.equal(machine.ref.get(controller.currentState()).supply.stock, stock);
    assert.equal(handCard(machineId), undefined);
});

test("SandboxController clears stale unit selection on seek/fork and sandboxDataPlugin fails loudly when pinned tables are missing", async () => {
    const units = await import("arkbattle/core/unit/index.js");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { unitKeyForId } = await import("arkbattle-web/integration");

    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: ["char_208_melan", "char_237_gravel"],
    });
    const controller = new SandboxController(scenario, () => {});
    const initialUi = controller.readUiSnapshot();
    const melanthaCard = initialUi.deck.find((card) => card.unitDefId === "char_208_melan");
    const gravelCard = initialUi.deck.find((card) => card.unitDefId === "char_237_gravel");
    assert.ok(melanthaCard && gravelCard);

    // Branch A: deploy Melantha via controller interaction handlers and select her.
    startPaused(controller);
    const handlers = controller.buildInteractionHandlers();
    controller.beginCardDrag(melanthaCard, 0, 0, 1);
    handlers.onDrop(deploymentTiles(controller.currentState(), melanthaCard.unitDefId)[0]);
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
    handlers.onDrop(deploymentTiles(controller.currentState(), gravelCard.unitDefId)[0]);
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
