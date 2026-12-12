// Contract: [Frostleaf](../../../../../docs/content/operators/guard/lord/frostleaf.md), [Lappland](../../../../../docs/content/operators/guard/lord/lappland.md), [Leto](../../../../../docs/content/operators/guard/lord/leto.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create as createLappland } from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { resolve as resolveLappland } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { createRequest, formula, output, apply, sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { update, setHook } from "../../../../../dist/core/unit/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 5, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_leto", level: 3 };

function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...placeOperator(battle(), create(parameters), [2, 1]),
        parameters,
    };
}

function enemy(state, position, layer = "GROUND", blockable = false) {
    return target(state, position, {
        layer: { type: layer },
        ...(blockable ? { blockable: { volume: 1, restrictions: [] },
            locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } } } : {}),
    }, blockable ? { locomotion: { mode: "WALK" } } : {});
}

test("LOR-Y counts present ranked enemies in its tile range, not attackable targets", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    const outside = enemy(first.state, [5.55, 1]);
    let state = step(outside.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
    const hidden = spawn(state, {
        id: "enemy-marker", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        vitality: vitality(1000), presence: {},
    }, [4, 1]);
    assert.equal(resolveSpeed(host.ref.get(hidden.state)), 100);
    state = step(hidden.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 112);

    state = update(state, hidden.ref, disappear());
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

function lappland(config = {}) {
    const parameters = resolveLappland({ ...base, level: 80, potential: 1, ...config }, tables);
    return { ...placeOperator(battle(), createLappland(parameters), [2, 1]), parameters };
}

function lapplandTarget(state, position, options = {}) {
    return target(state, position, {
        vitality: vitality(100000, { defense: attribute(100), resistance: attribute(20) }),
        ...options,
    });
}
test("Lord Combat prioritizes the blocked target", () => {
    const host = lappland();
    const air = lapplandTarget(host.state, [4, 1], { layer: { type: "AIR" } });
    const ground = enemy(air.state, [2.5, 1], "GROUND", true);
    let state = step(block(ground.state), []);
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    near(ground.ref.get(state).vitality.health.hp, 10000 - host.parameters.attributes.attack);
    assert.equal(air.ref.get(state).vitality.health.hp, 100000);
    assert.equal([...projectiles.all(state)].length, 0);
});

test("LOR-X adds a separate Arts request sharing the attack hit result, without recursion through source formula", () => {
    const host = lappland({ module: { id: "uniequip_002_whitew", level: 1 } });
    const calls = [];
    const received = [];
    const source = update(host.state, host.ref, setHook(sourceFormula, {
        id: "observe-source", priority: 1,
        invoke(state, { request }, value) {
            calls.push(request.attackType);
            return { state, value };
        },
    }));
    const other = lapplandTarget(source, [3, 1]);
    const victim = lapplandTarget(other.state, [4, 1], {
        layer: { type: "AIR" },
        hooks: Hooks.empty().set(receiving, {
            id: "observe-receiving", priority: 1,
            invoke(state, { request }, pending) {
                received.push([request.attackType, pending.type === "CANCELLED" ? pending.reason : pending.type]);
                return { state, value: pending };
            },
        }),
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    let state = step(victim.state, []);
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 100);
    assert.equal(victim.ref.get(state).vitality.health.hp, 100000);
    assert.ok(projectiles.all(state).some(p => p.definition.id === "projectile_whitew_atk"));
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    assert.equal(other.ref.get(state).vitality.health.hp, 100000);
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(hits.map(e => e.damageType), ["ARTS", "PHYSICAL"]);
    near(hits[0].amount, host.parameters.attributes.attack * 0.1 * 0.8);
    near(hits[1].amount, host.parameters.attributes.attack * 0.8 - 100);
    assert.deepEqual(calls, ["NORMAL"]);
    received.length = 0;
    state = update(state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "scenario/no-physical-hit", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    state = advanceUntil(state, () => received.length === 2, 100);
    assert.deepEqual(received, [["ADDITION", "HIT_FAILED"], ["NORMAL", "HIT_FAILED"]]);
});

test("LOR-X attributes the addition to the formula host and preserves the original damage source", () => {
    const host = lappland({ module: { id: "uniequip_002_whitew", level: 1 } });
    const other = lapplandTarget(host.state, [3, 1]);
    const received = [];
    const victim = lapplandTarget(other.state, [4, 1], {
        hooks: Hooks.empty().set(receiving, {
            id: "observe-attribution", priority: 1,
            invoke(state, { request }, pending) {
                received.push([request.attackType, request.source, request.killer]);
                return { state, value: pending };
            },
        }),
    });
    const request = createRequest({
        source: other.ref, target: victim.ref, attackHit: null, applyWay: "RANGED",
        parameters: { type: "PHYSICAL", attack: { power: 500 } },
    });
    const formulated = formula(victim.state, request, host.ref);
    assert.deepEqual(received, [["ADDITION", host.ref, host.ref]]);
    apply(output(formulated));
    assert.deepEqual(received, [["ADDITION", host.ref, host.ref], ["NORMAL", other.ref, other.ref]]);
});
