// Contract: [operator content](../../../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/operator.js";
import levelFixture from "../../../../fixtures/arknights/level_act1autochess_01.json" with { type: "json" };
import { operatorId, resolve } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { createRosterEffects } from "../../../../../dist/content/operators/caster/core-caster/eyjafjalla/talent.js";
import { createLevel } from "../../../../../dist/content/level/create.js";
import { initialize, initialCard, step } from "../../../../../dist/core/battle/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";

const base = { elite: 0, level: 1, skillIndex: 0, skillLevel: 1, potential: 1, trust: 0, module: null };
const max = { ...base, elite: 2, level: 90, skillLevel: 10, potential: 6, trust: 100 };
const moduleX = "uniequip_002_amgoat";

function rosterBattle(configuration) {
    const floor = { tileKey: "tile_floor", heightType: "LOWLAND", buildableType: "MELEE", passableMask: "ALL" };
    const wall = { tileKey: "tile_wall", heightType: "HIGHLAND", buildableType: "RANGED", passableMask: "FLY_ONLY" };
    const input = createLevel({
        ...levelFixture,
        options: { ...levelFixture.options, initialCost: 50 },
        predefines: null, waves: [], branches: null,
        mapData: { tiles: [floor, wall], map: [[0, 1]] },
    }, { tables, enemyDatabase: new Map(), tileDeploymentPrefabs: [] }, {
        schedule: { actions: [], branches: [] }, rngState: 14,
    });
    const parameters = resolve(configuration, tables);
    return initialize({
        ...input,
        initialCards: [...input.initialCards, initialCard({
            definition: createCard(parameters), unitDefinition: create(parameters),
        })],
        initialEffects: [...createRosterEffects(parameters), ...input.initialEffects],
    });
}

test("the standard roster deploys Eyjafjalla on ranged tiles with the X3 squad attack bonus", () => {
    const battle = rosterBattle({ ...max, module: { id: moduleX, level: 3 } });
    const [card] = cards.all(battle);
    assert.deepEqual(cards.positions(battle, card.ref), [[1, 0]]);
    const { state, value } = cards.deploy(battle, {
        card: card.ref, tilePosition: [1, 0], direction: "RIGHT", quote: null, restrictions: [],
    });
    assert.ok(value);
    const caster = value.get(state);
    assert.equal(caster.definition.id, operatorId);
    assert.equal(state.deployment.dp.balance, 31);
    assert.equal(resolveAttack(state, caster), (645 + 90 + 27 + 65) * 1.24);
});

test("Double Chant adds attack only on repeated casts in the same deployment", () => {
    let state = rosterBattle(base);
    const [card] = cards.all(state);
    function deploy() {
        const deployed = cards.deploy(state, { card: card.ref, tilePosition: [1, 0], direction: "RIGHT", quote: null, restrictions: [] });
        assert.ok(deployed.value);
        state = deployed.state;
        return deployed.value;
    }
    function cast(source, expectedAttack) {
        state = modify(state, source, 45, false).state;
        state = step(state, [{ type: "SKILL", ref: source, operation: "ACTIVATE" }]);
        assert.equal(resolveSpeed(source.get(state)), 130);
        assert.equal(resolveAttack(state, source.get(state)), expectedAttack);
    }
    const first = deploy();
    cast(first, 292);
    for (let i = 0; i < 750; i++) state = step(state, []);
    assert.equal(resolveSpeed(first.get(state)), 100);
    cast(first, 292 * 1.3);
    state = retreat(state, first);
    for (let i = 0; i < 2100; i++) state = step(state, []);
    const next = deploy();
    assert.notEqual(first, next);
    cast(next, 292);
});
