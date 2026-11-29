import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { createServer } from "vite";

const webRoot = path.resolve(new URL("..", import.meta.url).pathname);
let server;

before(async () => {
    server = await createServer({
        root: webRoot,
        configFile: path.join(webRoot, "vite.lib.config.ts"),
        server: { middlewareMode: true },
        appType: "custom",
        logLevel: "error",
    });
});

after(async () => {
    await server?.close();
});

test("BattleRunner captures every stepped tick at 2x speed, bumps revision on seek, and preserves history on invalid deploy", async () => {
    const cards = await server.ssrLoadModule("/../src/core/battle/deployment/deck/card/index.ts");
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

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
    assert.equal(
        runner.enqueue({
            type: "DEPLOY_UNIT",
            ref: cards.ref(melanthaCard),
            tilePosition: [6, 4],
            direction: "LEFT",
        }),
        true,
    );
    runner.setSpeed(2);

    // 0.09s at 2x speed = 0.18s simulated = 5 full ticks at 30 Hz.
    const batch = runner.advanceRealTime(0.09);
    assert.equal(batch.stepped.length, 5);
    assert.deepEqual(
        batch.stepped.map((s) => s.tick),
        [1, 2, 3, 4, 5],
    );
    assert.equal(runner.currentState().tick, 5);

    const historyBeforeSeek = runner.historyLength();
    const revBeforeSeek = runner.timelineRevision();
    runner.seek(2);
    assert.equal(runner.currentState().tick, 2);
    assert.equal(runner.isPaused(), true);
    assert.equal(runner.timelineRevision(), revBeforeSeek + 1);

    // Mudrock costs 36 DP, while T2 only has ~23 DP after Melantha; invalid deploy must not truncate history.
    const mudrockCard = [...cards.all(runner.currentState())].find(
        (c) => c.unitDefinition.id === "char_311_mudrok",
    );
    assert.ok(mudrockCard !== undefined);
    const accepted = runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cards.ref(mudrockCard),
        tilePosition: [4, 2],
        direction: "RIGHT",
    });
    assert.equal(accepted, false);
    assert.equal(runner.historyLength(), historyBeforeSeek);
});

test("projection preserves deployDirection/horizontalFacing, emits fatal damage floating text, and handles real combat", async () => {
    const cards = await server.ssrLoadModule("/../src/core/battle/deployment/deck/card/index.ts");
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");
    const { projectBattleSnapshot, extractSceneEvents } = await server.ssrLoadModule(
        "/src/projection/index.ts",
    );
    const { BoardPresentation } = await server.ssrLoadModule("/src/stage/presentation.ts");
    const { EMPTY_OVERLAY } = await server.ssrLoadModule("/src/scene/index.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());
    const presentation = new BoardPresentation();

    const initial = runner.currentState();
    const [melanthaCard] = [...cards.all(initial)];
    const cardRef = cards.ref(melanthaCard);
    const targetTile = [6, 4];

    assert.equal(
        runner.enqueue({
            type: "DEPLOY_UNIT",
            ref: cardRef,
            tilePosition: targetTile,
            direction: "LEFT",
        }),
        true,
    );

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

    const prevSnap = projectBattleSnapshot(runner.previousState(), scenario.resolveLabel);
    const currSnap = projectBattleSnapshot(runner.currentState(), scenario.resolveLabel);
    const melanthaView = currSnap.units.find((u) => u.definitionId === "char_208_melan");
    assert.ok(melanthaView !== undefined);
    assert.equal(melanthaView.deployDirection, "LEFT");
    assert.ok(melanthaView.horizontalFacing === "LEFT" || melanthaView.horizontalFacing === "RIGHT");

    const scene = presentation.composeScene(prevSnap, currSnap, 0.5, EMPTY_OVERLAY);
    assert.equal(scene.tick, runner.currentState().tick);
    assert.equal(scene.alpha, 0.5);

    presentation.reset();
    const afterReset = presentation.composeScene(currSnap, currSnap, 1, EMPTY_OVERLAY);
    assert.equal(afterReset.floatingEvents.length, 0);
});

test("projection reflects dynamic block volume modifiers and reports actual burst element type", async () => {
    const blocking = await server.ssrLoadModule("/../src/core/battle/blocking/index.ts");
    const blockable = await server.ssrLoadModule(
        "/../src/core/unit/capability/blocking/blockable/index.ts",
    );
    const cards = await server.ssrLoadModule("/../src/core/battle/deployment/deck/card/index.ts");
    const epDamage = await server.ssrLoadModule(
        "/../src/core/battle/resource/ep/damage/index.ts",
    );
    const presence = await server.ssrLoadModule("/../src/core/unit/capability/presence/index.ts");
    const units = await server.ssrLoadModule("/../src/core/unit/index.ts");
    const { projectBattleSnapshot } = await server.ssrLoadModule("/src/projection/index.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");

    const scenario = createSandboxScenario({
        squadSeed: 20261129,
        pinnedIds: ["char_208_melan", "char_311_mudrok"],
    });
    const runner = new BattleRunner(scenario.createInitialState());

    // Advance until Mudrock is affordable and a hound spawns, then deploy Melantha + Mudrock.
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

    // Trigger a BURN burst (1000 EP damage) on Melantha and verify snapshot type is BURN (not NEURAL).
    const epReq = {
        source: null,
        target: units.ref(melanthaUnit),
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "BURN", power: 1000 },
    };
    const epCalc = epDamage.calculateDamage(state, epReq, null);
    state = epDamage.applyDamage(epReq, epCalc, null).state;

    // Position hound onto Mudrock, acquire block, and add +1 volume modifier -> used block must be 2, not 1.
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
    const mudrockSnap = snapshot.units.find((u) => u.definitionId === "char_311_mudrok");
    assert.ok(melanthaSnap?.ep !== null && melanthaSnap?.ep !== undefined);
    assert.equal(melanthaSnap.ep.bursting, true);
    assert.equal(melanthaSnap.ep.type, "BURN");
    assert.equal(mudrockSnap?.block?.current, 2);
});

test("BoardPresentation snaps position on APPEAR without interpolating from disappeared coordinates", async () => {
    const { BoardPresentation } = await server.ssrLoadModule("/src/stage/presentation.ts");
    const { EMPTY_OVERLAY } = await server.ssrLoadModule("/src/scene/index.ts");

    const map = { rows: 3, columns: 3, tiles: [], markers: [] };
    const unitBase = {
        key: "unit:1",
        id: 1,
        definitionId: "enemy_test",
        label: "Test",
        side: "ENEMY",
        role: "ENEMY",
        profession: null,
        layer: "GROUND",
        tile: null,
        deployDirection: null,
        horizontalFacing: "LEFT",
        radius: 0.2,
        hp: { current: 100, max: 100 },
        sp: null,
        ep: null,
        block: null,
        statuses: [],
        draggable: false,
    };
    const prev = {
        tick: 10,
        map,
        units: [{ ...unitBase, present: false, position: [0, 0] }],
        projectiles: [],
        links: [],
    };
    const curr = {
        tick: 11,
        map,
        units: [{ ...unitBase, present: true, position: [2, 2] }],
        projectiles: [],
        links: [],
    };

    const presentation = new BoardPresentation();
    const scene = presentation.composeScene(prev, curr, 0.5, EMPTY_OVERLAY);
    assert.deepEqual(scene.units[0].position, [2, 2]);
});

test("ProceduralBoardSurface uses banker's rounding for half-tile elevation and places foundation below hole tiles", async () => {
    const { ProceduralBoardSurface, HOLE_Y, HIGHLAND_Y, LOWLAND_Y, roundToEven } =
        await server.ssrLoadModule("/src/stage/index.ts");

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

    // Core World.toTile([2.5, 1]) resolves to [2, 1] (LOWLAND), not [3, 1] (HIGHLAND).
    assert.equal(surface.surfaceHeightAt([2.5, 1]), LOWLAND_Y);
    assert.equal(surface.surfaceHeightAt([3, 1]), HIGHLAND_Y);
    assert.equal(surface.surfaceHeightAt([1, 1]), HOLE_Y);

    // Verify the foundation slab top stays strictly below the hole tile surface.
    const slabGroup = surface.group.children[0];
    const slab = slabGroup.children[0];
    slab.geometry.computeBoundingBox();
    const slabTopY = slab.position.y + slab.geometry.boundingBox.max.y;
    assert.ok(slabTopY < HOLE_Y, `foundation top (${slabTopY}) must be below HOLE_Y (${HOLE_Y})`);

    surface.dispose();
});

test("resolveDirectionFromProjection hits all four visible arrows even on narrow viewports where arrows are 16-19px away", async () => {
    const { resolveDirectionFromProjection } = await server.ssrLoadModule("/src/stage/pointer.ts");

    const narrowWheel = {
        center: { x: 195, y: 100 },
        arrows: {
            UP: { x: 195, y: 84 }, // 16px
            RIGHT: { x: 214, y: 100 }, // 19px
            DOWN: { x: 195, y: 116 }, // 16px
            LEFT: { x: 176, y: 100 }, // 19px
        },
    };

    assert.equal(resolveDirectionFromProjection(195, 84, narrowWheel).direction, "UP");
    assert.equal(resolveDirectionFromProjection(214, 100, narrowWheel).direction, "RIGHT");
    assert.equal(resolveDirectionFromProjection(195, 116, narrowWheel).direction, "DOWN");
    assert.equal(resolveDirectionFromProjection(176, 100, narrowWheel).direction, "LEFT");
    // Dead-center click remains a cancel zone.
    assert.equal(resolveDirectionFromProjection(195, 100, narrowWheel).direction, null);
    // Swiping far out to the right confirms RIGHT cleanly.
    assert.equal(resolveDirectionFromProjection(320, 100, narrowWheel).direction, "RIGHT");
});

test("OverlayRenderer reuses highlight meshes and materials across frames without recreating them", async () => {
    const { OverlayRenderer } = await server.ssrLoadModule("/src/stage/overlay-mesh.ts");
    const { EMPTY_OVERLAY } = await server.ssrLoadModule("/src/scene/index.ts");

    const overlays = new OverlayRenderer();
    const highlights = Array.from({ length: 27 }, (_, i) => ({
        position: [i % 9, Math.floor(i / 9)],
        kind: "DEPLOY_VALID",
    }));
    const overlay = { ...EMPTY_OVERLAY, highlights };

    overlays.sync(overlay, [], [], [], () => 0, () => 0, 0.016);
    const highlightsGroup = overlays.group.children[0];
    const firstChildren = [...highlightsGroup.children];
    assert.equal(firstChildren.length, 54);

    overlays.sync(overlay, [], [], [], () => 0, () => 0, 0.016);
    assert.equal(highlightsGroup.children.length, 54);
    for (let i = 0; i < firstChildren.length; i++) {
        assert.strictEqual(highlightsGroup.children[i], firstChildren[i]);
    }

    overlays.dispose();
});

test("projectRangeTiles rotates RIGHT-facing offsets cleanly and clamps to map bounds", async () => {
    const { projectRangeTiles, buildPreviewRanges } = await server.ssrLoadModule(
        "/src/projection/range.ts",
    );
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const battle = createSandboxScenario().createInitialState();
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

test("built public library entry resolves cleanly via package name 'arkbattle-web' with types", async () => {
    const libPath = path.join(webRoot, "dist/lib/index.js");
    const typesPath = path.join(webRoot, "dist/lib/web/src/index.d.ts");
    assert.equal(existsSync(libPath), true, "expected dist/lib/index.js to be built");
    assert.equal(existsSync(typesPath), true, "expected dist/lib/web/src/index.d.ts to be emitted");

    // Node package self-reference resolves package.json "exports" for "arkbattle-web".
    const lib = await import("arkbattle-web");
    assert.equal(typeof lib.BoardStage, "function");
    assert.equal(typeof lib.BoardPresentation, "function");
    assert.equal(typeof lib.BattleRunner, "function");
    assert.equal(typeof lib.projectBattleSnapshot, "function");
    assert.equal(typeof lib.extractSceneEvents, "function");
    assert.equal(typeof lib.resolveDirectionFromProjection, "function");
    assert.equal(typeof lib.roundToEven, "function");
    assert.equal("App" in lib, false, "public library entry must not expose sandbox App");
});

test("sandbox scenario draws 12 random operators from the 20-operator pool, spawns Roberta makeup machines, and projects new statuses", async () => {
    const cards = await server.ssrLoadModule("/../src/core/battle/deployment/deck/card/index.ts");
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");
    const { projectBattleSnapshot } = await server.ssrLoadModule("/src/projection/index.ts");
    const { createSandboxScenario, MAX_SQUAD_SIZE } = await server.ssrLoadModule(
        "/src/sandbox/scenario.ts",
    );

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
        assert.ok(
            initialCards.some((card) => card.unitDefinition.id === id),
            `expected ${id} in sandbox roster`,
        );
        assert.notEqual(scenario.resolveLabel(id), id);
        assert.ok(scenario.attackRangesByUnitDefId.has(id));
    }

    // Deploy Gravel (S2 passive barrier) and Roberta (spawns Makeup Machine card).
    const gravelCard = initialCards.find((card) => card.unitDefinition.id === "char_237_gravel");
    const robertaCard = initialCards.find((card) => card.unitDefinition.id === "char_484_robrta");
    assert.ok(gravelCard && robertaCard);

    assert.equal(
        runner.enqueue({
            type: "DEPLOY_UNIT",
            ref: cards.ref(gravelCard),
            tilePosition: [6, 4],
            direction: "LEFT",
        }),
        true,
    );
    runner.stepOnce();
    assert.equal(
        runner.enqueue({
            type: "DEPLOY_UNIT",
            ref: cards.ref(robertaCard),
            tilePosition: [4, 2],
            direction: "RIGHT",
        }),
        true,
    );
    runner.stepOnce();

    const state = runner.currentState();
    const machineCard = [...cards.all(state)].find(
        (card) => card.unitDefinition.id === "token_10018_robrta_mach",
    );
    assert.ok(machineCard !== undefined, "deploying Roberta should add Makeup Machine card");
    assert.equal(scenario.resolveLabel("token_10018_robrta_mach"), "造型仪");

    const snapshot = projectBattleSnapshot(state, scenario.resolveLabel);
    const gravelSnap = snapshot.units.find((unit) => unit.definitionId === "char_237_gravel");
    assert.ok(gravelSnap !== undefined);
    assert.ok(
        gravelSnap.statuses.some((status) => status.startsWith("BARRIER:")),
        `expected Gravel barrier status, got ${gravelSnap.statuses.join(",")}`,
    );
});
