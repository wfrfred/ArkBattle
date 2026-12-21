import assert from "node:assert/strict";
import { before, test } from "node:test";
import * as dp from "arkbattle/core/battle/deployment/dp/index.js";
import * as slot from "arkbattle/core/battle/deployment/slot/index.js";
import { sandboxOptions, loadSandbox } from "./sandbox-fixture.mjs";

const melantha = "char_208_melan";
const mudrock = "char_311_mudrok";
const gravel = "char_237_gravel";
let initial;
let formation;

before(async () => {
    formation = await loadSandbox("formation.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: [melantha, mudrock, gravel],
    });
    const state = scenario.createInitialState();
    initial = dp.modify(state, -state.deployment.dp.balance);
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
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        mapId: "m09",
        templateId: "04",
        groupId: "enemy_1195_sfyin_2",
        manual: false,
        squad: [melantha, mudrock],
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
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const single = (id) => createSandboxScenario({ ...sandboxOptions, manual: false, squad: [id] });
    const controller = new SandboxController(await single(melantha), () => {});
    controller.reset(await single(gravel));
    assert.deepEqual(controller.placements().map(({ id }) => id), [gravel]);
    controller.bench(gravel);
    controller.reset();
    assert.deepEqual(controller.placements(), []);
});

test("round 14 uses the selected battlefield's two halves, keeping the squad on the left and summoning Quintus's device", async () => {
    const { all } = await import("arkbattle/core/unit/index.js");
    const { step } = await import("arkbattle/core/battle/index.js");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const options = { ...sandboxOptions, mapId: "m03", manual: false, squad: [melantha, mudrock] };
    const normal = await createSandboxScenario(options);
    const controller = new SandboxController(normal, () => {});
    const placements = controller.placements();
    const boss = await createSandboxScenario({ ...options, bossId: "boss_4" });
    controller.reset(boss);
    assert.deepEqual(controller.placements(), placements.map(({ tile: [x, y], ...rest }) => ({
        ...rest, tile: [x, y + 1],
    })));
    controller.autoArrange();
    assert.ok(controller.placements().every(({ tile: [x] }) => x < 8));
    let state = controller.currentState();
    const crates = all(state).filter(unit => unit.definition.id === "trap_1105_accrate");
    assert.deepEqual(crates.map(unit => unit.position[0]).toArray().sort((a, b) => a - b), [3, 13]);
    state = step(state, []);
    const quintus = all(state).find(unit => unit.definition.id === "enemy_1521_dslily");
    assert.equal(quintus.vitality.health.hp, 6_555_000);
    while (state.tick < 1600) state = step(state, []);
    assert.equal(state.statistics.total, 55);
    assert.ok(all(state).some(unit => unit.definition.id === "trap_039_dstnta"));
});

test("round 15 shares each hit once across staggered patrols and nested attacks", async () => {
    const { lossCommitted } = await import("arkbattle/core/unit/capability/vitality/index.js");
    const { all, setHook, update } = await import("arkbattle/core/unit/index.js");
    const { step } = await import("arkbattle/core/battle/index.js");
    const { createRequest, deal } = await import("arkbattle/core/battle/resource/hp/damage/index.js");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, bossId: "boss_16" });
    const controller = new SandboxController(scenario, () => {});
    controller.stepOnce();
    assert.equal(controller.readUiSnapshot().bossHpRatio, 1);

    const fins = state => all(state).filter(unit => unit.definition.id === "enemy_9037_aceel_2").toArray();
    const hit = (state, target, power) => deal(state, createRequest({
        source: null, attackHit: null, target, applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power } },
    })).state;
    let state = controller.currentState();
    while (state.tick < 10) state = step(state, []);
    const [right] = fins(state);
    state = hit(state, right.ref, 1000);
    while (state.tick < 100) state = step(state, []);
    const [left, other] = fins(state).sort((a, b) => a.position[0] - b.position[0]);
    assert.ok(left.position[0] < 8 && other.position[0] > 8);
    state = update(state, left.ref, setHook(lossCommitted, {
        id: "nested-hit", priority: 1,
        invoke(current, context) {
            return { state: context.type === "DAMAGE" ? hit(current, right.ref, 500) : current, value: undefined };
        },
    }));
    state = hit(state, left.ref, 1000);
    assert.deepEqual(fins(state).map(unit => unit.vitality.health.hp), [8_194_375, 8_194_375]);
    assert.equal(state.events.filter(event => event.type === "DAMAGE").length, 2);
});

test("round 15 retains the local String and clears it when the protected Pipe falls", async () => {
    const { all } = await import("arkbattle/core/unit/index.js");
    const { step } = await import("arkbattle/core/battle/index.js");
    const { createRequest, deal } = await import("arkbattle/core/battle/resource/hp/damage/index.js");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, bossId: "boss_10" });
    let state = scenario.createInitialState();
    while (state.tick < 32) state = step(state, []);
    const pipe = all(state).find(unit => unit.definition.id === "enemy_9021_acduml_2");
    const string = all(state).find(unit => unit.definition.id === "enemy_9022_acdumm");
    assert.ok(pipe && string);
    state = deal(state, createRequest({
        source: null, attackHit: null, target: pipe.ref, applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 14_079_000 } },
    })).state;
    assert.equal(pipe.ref.get(state), undefined);
    assert.equal(string.ref.get(state), undefined);
});
