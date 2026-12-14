import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as dp from "arkbattle/core/battle/deployment/dp/index.js";
import * as slot from "arkbattle/core/battle/deployment/slot/index.js";
import { createServer } from "vite";
import { sandboxDataPlugin } from "../sandbox-data-plugin.mjs";
import { aueSourceResolve } from "../aue-source.mjs";
import { sandboxOptions } from "./sandbox-fixture.mjs";

const melantha = "char_208_melan";
const mudrock = "char_311_mudrok";
const gravel = "char_237_gravel";
let server;
let initial;
let formation;

before(async () => {
    server = await createServer({
        root: new URL("..", import.meta.url).pathname,
        configFile: false,
        plugins: [sandboxDataPlugin()],
        resolve: aueSourceResolve(),
        ssr: { external: ["arkbattle", "three"] },
        appType: "custom",
        logLevel: "error",
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, hmr: false, ws: false },
    });
    formation = await server.ssrLoadModule("/src/sandbox/formation.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: [melantha, mudrock, gravel],
    });
    const state = scenario.createInitialState();
    initial = dp.modify(state, -state.deployment.dp.balance);
});

after(async () => {
    await server?.close();
});

test("opening deployment runs left to right, top to bottom and waives only DP", () => {
    const state = formation.deployFormation(initial, [
        { id: gravel, tile: [2, 1], direction: "RIGHT" },
        { id: mudrock, tile: [1, 0], direction: "UP" },
        { id: melantha, tile: [1, 1], direction: "LEFT" },
    ]);
    assert.equal(state.tick, 0);
    assert.equal(state.deployment.dp.balance, 0);
    assert.equal(slot.remaining(state), slot.remaining(initial) - 3);
    const cards = state.deployment.history.map(({ card }) => card.get(state));
    assert.deepEqual(
        cards.map((card) => card.unitDefinition.id),
        [melantha, mudrock, gravel],
    );
    for (const { card } of state.deployment.history) {
        const before = card.get(initial);
        assert.equal(
            card.get(state).supply.stock,
            before.supply.stock - before.definition.supply.consumption,
        );
    }
});

test("dragging frees only the moving operator and reconfiguration drops invalid placements", () => {
    const first = { id: melantha, tile: [1, 1], direction: "LEFT" };
    const second = { id: mudrock, tile: [1, 0], direction: "UP" };
    const options = formation.placementOptions(initial, [first, second], first.id);
    assert.ok(
        options.some(
            ({ tile: [x, y], directions }) => x === 1 && y === 1 && directions.includes("LEFT"),
        ),
    );
    assert.ok(!options.some(({ tile: [x, y] }) => x === 1 && y === 0));

    const conflict = { ...first, id: gravel };
    const removed = { ...second, id: "removed" };
    const plan = [second, first, conflict, removed];
    assert.throws(() => formation.deployFormation(initial, plan), /无法.*1, 1/);
    assert.equal(initial.deployment.history.length, 0);
    assert.deepEqual(formation.retainFormation(initial, plan), [first, second]);
});

test("automatic blockers split between incoming lanes and face upstream", () => {
    const routes = [0, 1].map((row) => [
        [0, row],
        [1, row],
        [2, row],
    ]);
    const plan = formation.autoFormation(initial, [melantha, mudrock], routes);
    assert.deepEqual(plan, [
        { id: mudrock, tile: [1, 1], direction: "LEFT" },
        { id: melantha, tile: [1, 0], direction: "LEFT" },
    ]);
});

test("automatic battles assign both ground lanes and replay a manual skill at its first ready tick", async () => {
    const { catalog } = await server.ssrLoadModule("/src/sandbox/operators.ts");
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const initial = catalog.find((operator) => operator.id === mudrock).initial;
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        mapId: "m09",
        templateId: "04",
        groupId: "enemy_1195_sfyin_2",
        manual: false,
        squad: [melantha, { ...initial, skillIndex: 2 }],
    });
    const controller = new SandboxController(scenario, () => {});
    const plan = controller.placements();
    assert.equal(new Set(plan.map(({ tile }) => tile[1])).size, 2);
    for (let tick = 0; tick < 300; tick++) {
        controller.stepOnce();
    }
    const state = controller.currentState();
    const deployed = state.deployment.history.find(({ card }) => card.get(state).unitDefinition.id === mudrock);
    assert.ok(deployed.unit.get(state).skill.activation);
    controller.seek(299);
    controller.stepOnce();
    assert.equal(controller.currentState(), state);
    controller.reset();
    assert.deepEqual(controller.placements(), plan);
});

test("changing the entire lineup places the new squad but restarting preserves a manual bench", async () => {
    const { createSandboxScenario } = await server.ssrLoadModule("/src/sandbox/scenario.ts");
    const { SandboxController } = await server.ssrLoadModule("/src/sandbox/controller.ts");
    const single = (id) => createSandboxScenario({ ...sandboxOptions, manual: false, squad: [id] });
    const controller = new SandboxController(await single(melantha), () => {});
    controller.reset(await single(gravel));
    assert.deepEqual(controller.placements().map(({ id }) => id), [gravel]);
    controller.bench(gravel);
    controller.reset();
    assert.deepEqual(controller.placements(), []);
});
