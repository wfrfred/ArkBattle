import assert from "node:assert/strict";
import { before, test } from "node:test";
import * as dp from "arkbattle/core/battle/deployment/dp/index.js";
import * as slot from "arkbattle/core/battle/deployment/slot/index.js";
import { player, sandboxOptions, startPaused, loadSandbox } from "./sandbox-fixture.mjs";

const melantha = "char_208_melan";
const mudrock = "char_311_mudrok";
const gravel = "char_237_gravel";
let initial;
let formation;
let staleCard;

function cardRef(id) {
    return formation.findCard(initial, player(initial), id).ref;
}

function positions(plan) {
    return plan.map(({ id, tile, direction }) => ({ id, tile, direction }));
}

before(async () => {
    formation = await loadSandbox("formation.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({
        ...sandboxOptions,
        squad: [melantha, mudrock, gravel],
    });
    const state = scenario.createInitialState();
    initial = dp.modify(state, player(state), -player(state).get(state).dp.balance);
    const previous = scenario.createInitialState();
    staleCard = formation.findCard(previous, player(previous), melantha).ref;
});

test("opening deployment runs left to right, top to bottom and waives only DP", () => {
    const state = formation.deployFormation(initial, player(initial), [
        { id: gravel, cardRef: cardRef(gravel), tile: [2, 1], direction: "RIGHT" },
        { id: mudrock, cardRef: cardRef(mudrock), tile: [1, 0], direction: "UP" },
        { id: melantha, cardRef: cardRef(melantha), tile: [1, 1], direction: "LEFT" },
    ]);
    assert.equal(state.tick, 0);
    assert.equal(player(state).get(state).dp.balance, 0);
    assert.equal(slot.remaining(state, player(state)), slot.remaining(initial, player(initial)) - 3);
    const cards = player(state).get(state).history.map(({ card }) => card.get(state));
    assert.deepEqual(
        cards.map((card) => card.unitDefinition.id),
        [melantha, mudrock, gravel],
    );
    for (const { card } of player(state).get(state).history) {
        const before = card.get(initial);
        assert.equal(
            card.get(state).supply.stock,
            before.supply.stock - before.definition.supply.consumption,
        );
    }
});

test("reserve swaps survive recruitment and a cancelled placement keeps its original slot", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { preparationArea } = await loadSandbox("board/area.ts");
    const { benchKey } = await loadSandbox("bench.ts");
    const scenario = squad => createSandboxScenario({ ...sandboxOptions, manual: false, mapId: "m03", squad });
    const first = await scenario([melantha, mudrock]);
    const controller = new SandboxController(first, () => {});
    const handlers = controller.buildInteractionHandlers();
    const { hand, equipment } = preparationArea(first.plan);
    const target = controller.placements().find(p => p.id === melantha).tile;
    const drag = (key, tile) => {
        assert.ok(handlers.onUnitDragStart(key));
        handlers.onDrop(tile);
    };
    const reserve = i => benchKey(controller.benchCards()[i], i);
    const slots = () => controller.benchCards().map(card => card?.unitDefId);
    for (const piece of controller.placements()) {
        drag(formation.placementKey(piece), hand[piece.id === melantha ? 4 : 5]);
    }
    drag(reserve(4), hand[5]);
    controller.reset(await scenario([gravel, mudrock, melantha]));
    assert.equal(slots()[0], gravel);
    assert.deepEqual(slots().slice(4, 6), [mudrock, melantha]);

    drag(reserve(5), equipment[0]);
    drag(reserve(5), target);
    handlers.onDirectionCancel();
    assert.equal(slots()[5], melantha);
    drag(reserve(5), target);
    handlers.onDirectionConfirm("LEFT");
    assert.deepEqual(positions(controller.placements()), [{ id: melantha, tile: target, direction: "LEFT" }]);
    assert.equal(controller.benchCards()[5], null);
});

test("full deployment still permits bench swaps and external overflow drags", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { preparationArea } = await loadSandbox("board/area.ts");
    const { benchKey } = await loadSandbox("bench.ts");
    const { catalog } = await loadSandbox("operators.ts");
    const squad = catalog.slice(0, 20).map(entry => entry.id);
    const scenario = await createSandboxScenario({ ...sandboxOptions, manual: false, mapId: "m03", squad });
    const controller = new SandboxController(scenario, () => {});
    const handlers = controller.buildInteractionHandlers();
    const { hand } = preparationArea(scenario.plan);
    const before = controller.benchCards();
    const layout = controller.placements();
    assert.equal(controller.readUiSnapshot().slotsRemaining, 0);
    assert.ok(before.length > hand.length);
    assert.ok(handlers.onUnitDragStart(benchKey(before[0], 0)));
    handlers.onDrop(hand[1]);
    assert.deepEqual(controller.benchCards().slice(0, 2), [before[1], before[0]]);
    controller.beginCardDrag(before[10], 0, 0, 1);
    handlers.onDrop(hand[0]);
    assert.equal(controller.benchCards()[0], before[10]);
    assert.equal(controller.benchCards()[10], before[1]);
    assert.equal(controller.placements(), layout);
});

test("devices can be arranged left of their owner and moved individually when the stack is empty", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { SandboxController } = await loadSandbox("controller.ts");
    const owner = "char_484_robrta";
    const machine = "token_10018_robrta_mach";
    const scenario = await createSandboxScenario({
        ...sandboxOptions, manual: false, mapId: "m03", squad: [owner],
    });
    const controller = new SandboxController(scenario, () => {});
    const handlers = controller.buildInteractionHandlers();
    const hand = id => controller.readUiSnapshot().deck.find(card => card.unitDefId === id);
    const drop = x => {
        handlers.onDrop([x, 0]);
        handlers.onDirectionConfirm("RIGHT");
    };
    const place = (id, x) => {
        controller.beginCardDrag(hand(id), 0, 0, 1);
        drop(x);
    };
    place(owner, 7);
    const stack = () => controller.benchCards().filter(card => card?.unitDefId === machine);
    for (const x of [1, 2, 3]) {
        assert.deepEqual(stack().map(card => card.stock), [4 - x]);
        place(machine, x);
    }
    assert.deepEqual(stack(), []);
    const middle = controller.placements().find(entry => entry.tile[0] === 2);
    assert.ok(handlers.onUnitDragStart(formation.placementKey(middle)));
    drop(4);
    const opening = controller.currentState();
    assert.equal(player(opening).get(opening).history.length, 0);
    startPaused(controller);
    const battle = controller.currentState();
    assert.deepEqual(
        player(battle).get(battle).history.map(({ unit }) => unit.get(battle).occupancy.tile),
        [[7, 0], [1, 0], [3, 0], [4, 0]],
    );
    controller.reset();
    controller.bench(owner);
    assert.deepEqual(controller.placements(), []);
    assert.equal(hand(machine), undefined);
    assert.deepEqual(stack(), []);
});

test("dragging frees only the moving operator and reconfiguration drops invalid placements", () => {
    const first = { id: melantha, cardRef: cardRef(melantha), tile: [1, 1], direction: "LEFT" };
    const second = { id: mudrock, cardRef: cardRef(mudrock), tile: [1, 0], direction: "UP" };
    const options = formation.placementOptions(initial, player(initial), [first, second], first.cardRef, first);
    assert.ok(
        options.some(
            ({ tile: [x, y], directions }) => x === 1 && y === 1 && directions.includes("LEFT"),
        ),
    );
    assert.ok(!options.some(({ tile: [x, y] }) => x === 1 && y === 0));

    const conflict = { ...first, id: gravel, cardRef: cardRef(gravel) };
    const removed = { ...second, id: melantha, cardRef: staleCard };
    const plan = [second, first, conflict, removed];
    assert.throws(() => formation.deployFormation(initial, player(initial), plan), /无法.*1, 1/);
    assert.equal(player(initial).get(initial).history.length, 0);
    assert.deepEqual(formation.planFormation(initial, player(initial), plan).placements, [first, second]);
});

test("automatic blockers split between incoming lanes and face upstream", () => {
    const routes = [0, 1].map((row) => [
        [0, row],
        [1, row],
        [2, row],
    ]);
    const plan = formation.autoFormation(initial, player(initial), [melantha, mudrock], routes);
    assert.deepEqual(plan.placements, [
        { id: mudrock, cardRef: cardRef(mudrock), tile: [1, 1], direction: "LEFT" },
        { id: melantha, cardRef: cardRef(melantha), tile: [1, 0], direction: "LEFT" },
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
    const deployed = player(state).get(state).history.find(({ card }) => card.get(state).unitDefinition.id === mudrock);
    assert.ok(deployed.unit.get(state).skill.activation);
    controller.seek(299);
    controller.stepOnce();
    assert.equal(controller.currentState(), state);
    controller.reset();
    assert.deepEqual(positions(controller.placements()), positions(plan));
    for (const { cardRef } of controller.placements()) {
        assert.ok(cardRef.get(controller.currentState()));
        assert.equal(cardRef.get(state), undefined);
    }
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
    assert.deepEqual(positions(controller.placements()), positions(placements).map(({ tile: [x, y], ...rest }) => ({
        ...rest, tile: [x, y + 1],
    })));
    const handlers = controller.buildInteractionHandlers();
    const moving = controller.placements()[0];
    assert.ok(handlers.onUnitDragStart(formation.placementKey(moving)));
    handlers.onDrop([7, -1]);
    assert.equal(controller.benchCards().length, 10);
    assert.equal(controller.benchCards()[9].ref, moving.cardRef);
    controller.autoArrange();
    assert.ok(controller.benchCards().every(card => card === null));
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

test("the player hand and deployment command ignore an earlier account with the same operator", async () => {
    const { initialize } = await import("arkbattle/core/battle/index.js");
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const scenario = await createSandboxScenario({ ...sandboxOptions, squad: [melantha] });
    const account = (id, balance, limit) => ({
        id, costCeiling: 99, slot: { limit },
        dp: { initial: balance, min: 0, max: 99, recoveryInterval: 30 },
        initialCards: [scenario.plan.squad[0]], initialEffects: [], initialUnits: [],
    });
    const other = account("other", 1, 1);
    const create = deployments => initialize({
        deployments, map: initial.battlefield.map, moveMultiplier: 1, pushMultiplier: 1,
        lifePoints: { balance: 1, temporary: 0 }, rngState: 1,
        initialEffects: [], initialUnits: [], schedule: { waves: [], branches: {} },
    });
    const controller = new SandboxController({
        ...scenario,
        createInitialState: () => create([other, account("player", 80, 3)]),
    }, () => {});
    const battle = controller.currentState();
    const view = controller.readUiSnapshot();
    assert.equal(view.dp, 80);
    assert.equal(view.slotsRemaining, 3);
    assert.equal(view.deck.length, 1);
    const [card] = view.deck;
    assert.equal(card.ref.get(battle).deployment, player(battle));
    assert.deepEqual(controller.benchCards(), []);
    startPaused(controller);
    controller.beginCardDrag(card, 0, 0, 1);
    const handlers = controller.buildInteractionHandlers();
    handlers.onDrop([2, -2]);
    assert.equal(controller.readUiSnapshot().pendingPickerLabel, null);
    assert.equal(controller.currentState(), battle);
    controller.beginCardDrag(card, 0, 0, 2);
    handlers.onDrop([1, 1]);
    handlers.onDirectionConfirm("LEFT");
    const state = controller.currentState();
    assert.equal(player(state).get(state).history[0].card, card.ref);
    assert.equal(state.deployments.keys().find(ref => ref.id === "other").get(state).history.length, 0);
    const { playerDeployment } = await loadSandbox("data.ts");
    assert.throws(() => playerDeployment(create([other])), /player/);
});
