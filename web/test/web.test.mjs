import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server;

before(async () => {
    server = await createServer({
        root: new URL("..", import.meta.url).pathname,
        server: { middlewareMode: true },
        appType: "custom",
        logLevel: "error",
    });
});

after(async () => {
    await server?.close();
});

test("BattleRunner captures every stepped tick at 2x speed and bumps revision on seek", async () => {
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const scenario = createSandboxScenario();
    const runner = new BattleRunner(scenario.createInitialState());
    runner.setSpeed(2);

    // 0.09s at 2x speed = 0.18s simulated = 5 full ticks at 30 Hz.
    const batch = runner.advanceRealTime(0.09);
    assert.equal(batch.stepped.length, 5);
    assert.deepEqual(
        batch.stepped.map((s) => s.tick),
        [1, 2, 3, 4, 5],
    );
    assert.equal(runner.currentState().tick, 5);

    const revBeforeSeek = runner.timelineRevision();
    runner.seek(2);
    assert.equal(runner.currentState().tick, 2);
    assert.equal(runner.isPaused(), true);
    assert.equal(runner.timelineRevision(), revBeforeSeek + 1);
});

test("projection preserves Occupancy deployDirection and Facing horizontalFacing separately and handles real combat", async () => {
    const cards = await server.ssrLoadModule("/../src/core/battle/deployment/deck/card/index.ts");
    const { BattleRunner } = await server.ssrLoadModule("/src/runtime/runner.ts");
    const { projectBattleSnapshot, extractSceneEvents } = await server.ssrLoadModule(
        "/src/projection/index.ts",
    );
    const { BoardPresentation } = await server.ssrLoadModule("/src/stage/presentation.ts");
    const { EMPTY_OVERLAY } = await server.ssrLoadModule("/src/scene/index.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");

    const scenario = createSandboxScenario();
    const runner = new BattleRunner(scenario.createInitialState());
    const presentation = new BoardPresentation();

    // Deploy Melantha facing UP on a valid melee tile.
    const initial = runner.currentState();
    const [melanthaCard] = [...cards.all(initial)];
    const cardRef = cards.ref(melanthaCard);
    const valid = cards.positions(initial, cardRef);
    assert.ok(valid.length > 0);

    const targetTile = [6, 4];
    assert.ok(valid.some(([col, row]) => col === targetTile[0] && row === targetTile[1]));

    runner.enqueue({
        type: "DEPLOY_UNIT",
        ref: cardRef,
        tilePosition: targetTile,
        direction: "UP",
    });

    let totalSceneEvents = 0;
    for (let i = 0; i < 240; i++) {
        const next = runner.stepOnce();
        const events = extractSceneEvents(next);
        totalSceneEvents += events.length;
        presentation.ingestEvents(events);
        presentation.advance(1 / 30);
    }

    assert.ok(totalSceneEvents > 0, "expected real combat events during 8s of sandbox battle");

    const prevSnap = projectBattleSnapshot(runner.previousState(), scenario.resolveLabel);
    const currSnap = projectBattleSnapshot(runner.currentState(), scenario.resolveLabel);
    const melanthaView = currSnap.units.find((u) => u.definitionId === "char_208_melan");
    assert.ok(melanthaView !== undefined);
    assert.equal(melanthaView.deployDirection, "UP");
    assert.ok(melanthaView.horizontalFacing === "LEFT" || melanthaView.horizontalFacing === "RIGHT");

    const scene = presentation.composeScene(prevSnap, currSnap, 0.5, EMPTY_OVERLAY);
    assert.equal(scene.tick, runner.currentState().tick);
    assert.equal(scene.alpha, 0.5);

    presentation.reset();
    const afterReset = presentation.composeScene(currSnap, currSnap, 1, EMPTY_OVERLAY);
    assert.equal(afterReset.floatingEvents.length, 0);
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
