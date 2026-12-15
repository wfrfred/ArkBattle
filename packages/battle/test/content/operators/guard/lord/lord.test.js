// Contract: [Lord](../../../../../../../docs/content/operators/guard/lord/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as createThorns } from "../../../../../dist/content/operators/guard/lord/thorns/unit.js";
import { resolve as resolveThorns } from "../../../../../dist/content/operators/guard/lord/thorns/parameters.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { tables } from "../../../../helpers/tables.js";
import { create as createLappland } from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { resolve as resolveLappland } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import { receiving } from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { update, setHook } from "../../../../../dist/core/unit/index.js";
import { disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, near } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";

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

test("Lord prioritizes the blocked target and delivers the entire round in melee", () => {
    const host = lappland({ skillIndex: 1 });
    const air = lapplandTarget(host.state, [4, 1], { layer: { type: "AIR" } });
    const ground = enemy(air.state, [2.5, 1], "GROUND", true);
    const blocked = block(ground.state);
    const released = current => current.events.some(event => event.type === "ACTION_RELEASED");
    const normal = advanceUntil(blocked, released, 40);
    near(ground.ref.get(normal).vitality.health.hp, 10000 - host.parameters.attributes.attack);
    assert.equal(air.ref.get(normal).vitality.health.hp, 100000);
    assert.equal([...projectiles.all(normal)].length, 0);

    const charged = skill.modify(blocked, host.ref, host.parameters.skill.cost, false).state;
    const state = advanceUntil(charged, released, 40);
    const hits = state.events.filter(event => event.type === "DAMAGE" && event.amount > 0);
    assert.deepEqual(hits.map(event => [event.targetUnitId, event.damageType]), [
        [ground.ref.id, "ARTS"], [air.ref.id, "ARTS"],
    ]);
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

test("LOR-Delta derives a separate neural request from the received HP amount", () => {
    const data = resolveThorns({ ...base, module: { id: "uniequip_003_thorns", level: 1 } }, tables);
    const host = placeOperator(battle(), createThorns(data), [2, 1]);
    const observed = [];
    const victim = target(host.state, [3, 1], {
        elemental: elemental(enemyBursts), vitality: vitality(10000, { defense: attribute(100) }),
        hooks: Hooks.empty().set(ep.receiving, {
            id: "scenario/ep", priority: 0,
            invoke(state, { request }, value) {
                observed.push([request.attackType, request.applyWay, request.parameters.type]);
                return { state, value };
            },
        }),
    });
    const state = advanceUntil(victim.state, current => current.events.some(e => e.type === "ELEMENTAL_INJURY"), 40);
    near(1000 - victim.ref.get(state).elemental.ep.NEURAL, (data.attributes.attack * 0.8 - 100) * 0.1);
    assert.deepEqual(observed, [["NONE", "NONE", "NEURAL"]]);
});
