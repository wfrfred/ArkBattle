// Contract: [Greythroat](../../../../../docs/content/operators/sniper/marksman/greythroat.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { attribute } from "../../../../helpers/attribute.js";

test("Marksman prefers air and gains conditional MAR-Y speed from an in-range ground enemy", () => {
    const parameters = resolve({
        elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: { id: "uniequip_002_swllow", level: 3 },
    }, tables);
    const host = placeOperator(battle([], { rngState: 1 }), create(parameters), [2, 1]);
    assert.equal(resolveSpeed(host.ref.get(host.state)), 106);
    const ground = target(host.state, [3,1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] },
    });
    const flying = target(ground.state, [4,1], { layer: { type: "AIR" } });
    let state = advanceUntil(flying.state, current => current.events.some(e => e.type === "DAMAGE"), 150);
    assert.equal(state.events.find(e => e.type === "DAMAGE").targetUnitId, flying.ref.id);
    assert.equal(resolveSpeed(host.ref.get(state)), 114);
    state = install(state, ground.ref, invisible, {
        source: null,
        scopes: [],
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    }).state;
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 114);
    state = step(remove(state, ground.ref, { reason: "DEATH", killer: null }), []);
    assert.equal(resolveSpeed(host.ref.get(state)), 106);
});
