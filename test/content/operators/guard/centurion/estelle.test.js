// Contract: [Content](../../../../../docs/architecture/content.md), [Targeting](../../../../../docs/architecture/targeting.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/estelle/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { setCapacityContribution } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { fixtureBattle, spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_estell", level: 3 };
const position = [1, 0];
function setup(configuration = {}) {
    return spawn(fixtureBattle(), create(resolve({ ...base, ...configuration }, tables)), position, {
        occupancy: { tile: position, direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
}
function enemy(state, position, taunt = 0, category = "DEFAULT") {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        layer: { type: "GROUND" },
        targetable: { category, hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        hitbox: { shape: { type: "CIRCLE", radius: 0.1, offset: [0, 0] } },
        vitality: vitality(10000),
    }, position);
}
const hit = (state, target, power, type = "TRUE") => damage(state, { source: null, target, parameters: parameters(power, type) });

test("Estelle caps her attack by current block capacity, fills by creation order, and S1 boosts every hit", () => {
    const { ref: host, state: initial } = setup();
    let state = skill.modify(initial, host, 35, false).state;
    state = skill.activate(state, skill.ref(host.get(state).skill), null).state;
    const enemies = [];
    for (const taunt of [-1, 0, 0, 2]) {
        const next = enemy(state, [2, 0], taunt);
        enemies.push(next.ref);
        state = next.state;
    }
    for (let tick = 0; tick <= 11; tick++) state = advanceActions({ ...state, tick });
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [8758, 8758, 8758, 10000]);

    state = update(state, host, setCapacityContribution({ id: "zero-block", group: null, value: [{ type: "ZERO" }] }));
    for (let tick = 12; tick <= 47; tick++) state = advanceActions({ ...state, tick });
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [7516, 8758, 8758, 10000]);
});

test("nearby enemy deaths heal Estelle during S2 while ordinary healing selection is locked", () => {
    const { state: initial, ref: host } = setup({ module: moduleY, potential: 5, skillIndex: 1 });
    const full = host.get(initial).vitality.health.hp;
    let state = hit(initial, host, full / 2).state;
    assert.equal(host.get(state).skill.sp.value, 11);
    state = skill.modify(state, host, 9, false).state;
    state = skill.activate(state, skill.ref(host.get(state).skill), null).state;
    assert.equal(resolveAttack(state, host.get(state)), (690 + 52) * 2.5);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);

    for (const [position, category, reason] of [
        [[4, 0], "DEFAULT", "DEATH"], [[1, 1], "DEVICE", "DEATH"], [[1, 1], "DEFAULT", "EXIT"],
    ]) {
        const target = enemy(state, position, 0, category);
        state = remove(target.state, target.ref, reason === "DEATH" ? { reason, killer: null } : { reason });
    }
    assert.equal(host.get(state).vitality.health.hp, full / 2);
    const nearby = enemy(state, [0, 1]);
    state = hit(nearby.state, nearby.ref, 10000).state;
    assert.equal(host.get(state).vitality.health.hp, full / 2 + full * 0.18);

    state = skill.advance({ ...state, tick: 450 }, host);
    assert.equal(resolveAttack(state, host.get(state)), 742);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), true);
});

test("Estelle's module reduces only physical damage strictly above half HP", () => {
    const { ref: host, state: initial } = setup({ module: { ...moduleY, level: 1 } });
    const full = host.get(initial).vitality.health.hp;
    assert.equal(hit(initial, host, 415, "PHYSICAL").value.application.hpLoss, 80);
    assert.equal(hit(initial, host, 100, "ARTS").value.application.hpLoss, 100);
    const incoming = {
        source: null, target: host, killer: null, attackType: "NORMAL", applyWay: "NONE",
        nature: "DAMAGE", hitRecovery: true, parameters: parameters(415, "PHYSICAL"),
    };
    const excluded = hpDamage.applyDamage(incoming, hpDamage.calculateDamage(initial, incoming, null), {
        exclude: [[hpDecrease.receiving, "estelle/physical-resistance"]], forbidden: new Set(),
    });
    assert.equal(excluded.value.application.hpLoss, 100);
    assert.equal(damage(initial, { ...incoming, nature: "LOSS" }).value.application.hpLoss, 100);
    assert.equal(applyAdjustment(initial, { source: null, target: host, killer: null, delta: -100 }).value.received.amount, 100);

    const fixed = update(initial, host, setHook(hpDecrease.receiving, {
        id: "fix-amount", priority: 1,
        invoke: (state, _context, pending) => ({ state, value: hpDecrease.fix(pending) }),
    }));
    assert.deepEqual(hit(fixed, host, 415, "PHYSICAL").value.received, { type: "FIXED", amount: 100 });
    const cancelled = update(initial, host, setHook(hpDecrease.receiving, {
        id: "evade", priority: 1,
        invoke: (state, context, pending) => ({ state, value: hpDecrease.cancel(pending, "MISS", context.forbidden) }),
    }));
    assert.deepEqual(hit(cancelled, host, 415, "PHYSICAL").value.received, { type: "CANCELLED", reason: "MISS", amount: 100 });
    const half = hit(initial, host, full / 2).state;
    assert.equal(hit(half, host, 415, "PHYSICAL").value.application.hpLoss, 100);
});

test("Estelle's module samples the current bloodline after earlier HP decrease receiving hooks", () => {
    const { ref: host, state: initial } = setup({ module: { ...moduleY, level: 1 } });
    const full = host.get(initial).vitality.health.hp;
    const wounded = update(initial, host, setHook(hpDecrease.receiving, {
        id: "wound-before-reduction", priority: 1,
        accepts: (_state, context) => context.type === "DAMAGE",
        invoke(state, _context, pending) {
            return {
                state: applyAdjustment(state, { source: null, target: host, killer: null, delta: -full / 2 }).state,
                value: pending,
            };
        },
    }));
    const result = hit(wounded, host, 415, "PHYSICAL");
    assert.equal(result.value.application.hpLoss, 100);
    assert.equal(host.get(result.state).vitality.health.hp, full / 2 - 100);
});

test("Estelle's unlocks distinguish elite zero, potential five and the first module upgrade", () => {
    const e0 = { ...base, elite: 0, level: 45, skillLevel: 4 };
    assert.equal(resolve(e0, tables).healing, null);
    assert.throws(() => resolve({ ...e0, skillIndex: 1 }, tables), /locked/);
    assert.equal(resolve({ ...base, elite: 1, level: 60, skillLevel: 7, potential: 5 }, tables).healing.ratio, 0.09);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 1 } }, tables).healing.ratio, 0.12);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 2 } }, tables).healing.ratio, 0.14);
    assert.throws(() => resolve({ ...base, level: 39, module: moduleY }, tables), /higher elite phase or level/);
});
