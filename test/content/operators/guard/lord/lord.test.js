// Contract: [Frostleaf](../../../../../docs/content/operators/guard/lord/frostleaf.md), [Lappland](../../../../../docs/content/operators/guard/lord/lappland.md), [Leto](../../../../../docs/content/operators/guard/lord/leto.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create as createLappland } from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { resolve as resolveLappland } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step, isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import { sourceFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove, update, setHook } from "../../../../../dist/core/unit/index.js";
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

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

test("LOR-Y samples occupied tiles each Effect Tick independently of Leto's S1 and talent", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    // Hit circles overlap the range, but the center rounds outside it.
    const outside = enemy(first.state, [5.55, 1]);
    let state = activate(outside.state, host.ref);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    assert.equal(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 1.45);
    const second = enemy(state, [4, 1], "AIR");
    assert.equal(resolveSpeed(host.ref.get(second.state)), 180);
    state = step(second.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    const module = effects.ref(effects.forHost(state, host.ref).find(effect => effect.definition.id === "lord/module-speed"));
    state = effects.setEnabled(state, module, false);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = effects.setEnabled(state, module, true);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    state = remove(state, second.ref, { reason: "RETREAT" });
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

test("LOR-Y counts a non-targetable ranked enemy on the first Effect Tick and excludes it when absent", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    const hidden = spawn(first.state, {
        id: "enemy-marker", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" },
        vitality: vitality(1000), presence: {},
    }, [4, 1]);
    assert.equal(resolveSpeed(host.ref.get(hidden.state)), 100);
    let state = step(hidden.state, []);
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
test("Lord Combat prioritizes the blocked target and uses Lappland's 1.1 timing cap", () => {
    const host = lappland();
    const air = lapplandTarget(host.state, [4, 1], { layer: { type: "AIR" } });
    const ground = enemy(air.state, [2.5, 1], "GROUND", true);
    let state = step(block(ground.state), []);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 16);
    near(ground.ref.get(state).vitality.health.hp, 10000 - host.parameters.attributes.attack);
    assert.equal(air.ref.get(state).vitality.health.hp, 100000);
    assert.equal([...projectiles.all(state)].length, 0);
});

test("LOR-X adds independent Arts before the main hit, without ranged falloff or source formula recursion", () => {
    const host = lappland({ module: { id: "uniequip_002_whitew", level: 1 } });
    const calls = [];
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
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    let state = step(victim.state, []);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    assert.equal(started.payload.targetUnitId, victim.ref.id);
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 100);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 17);
    assert.equal(victim.ref.get(state).vitality.health.hp, 100000);
    assert.ok(projectiles.all(state).some(p => p.definition.id === "projectile_whitew_atk"));
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 100);
    assert.equal(other.ref.get(state).vitality.health.hp, 100000);
    const hits = state.events.filter(e => e.type === "DAMAGE");
    assert.deepEqual(hits.map(e => e.damageType), ["ARTS", "PHYSICAL"]);
    near(hits[0].amount, host.parameters.attributes.attack * 0.1 * 0.8);
    near(hits[1].amount, host.parameters.attributes.attack * 0.8 - 100);
    assert.deepEqual(calls, ["NORMAL"]);
});
