// Contract: [Estelle](../../../../../docs/content/operators/guard/centurion/estelle.md), [Specter](../../../../../docs/content/operators/guard/centurion/specter.md), [Varkis](../../../../../docs/content/operators/guard/centurion/varkis.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve as resolveSpecter } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import { create as createSpecter } from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import { step, isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { spawn } from "../../../../helpers/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/estelle/unit.js";
import { ground, setCapacityContribution } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import * as hpDecrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_estell", level: 3 };
const position = [1, 0];
function setup(configuration = {}) {
    return placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }),
        create(resolve({ ...base, ...configuration }, tables)), position);
}
function enemy(state, position, taunt = 0, category = "DEFAULT") {
    return target(state, position, {
        targetable: { category, hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
    });
}
const hit = (state, target, power, type = "TRUE") => damage(state, { source: null, target, parameters: parameters(power, type) });

test("Centurion prioritizes blocked targets, fills by creation order, and keeps at least one target; Estelle S1 boosts all hits", () => {
    const { ref: host, state: initial } = setup();
    let state = chargeAndActivate(initial, host, 35).state;
    const enemies = [];
    for (const taunt of [-1, 0, 2]) {
        const next = enemy(state, [2, 0], taunt);
        enemies.push(next.ref);
        state = next.state;
    }
    const held = target(state, [1.5, 0], { blockable: { volume: 1, restrictions: [] } });
    enemies.push(held.ref);
    state = blocking.acquire(held.state, host, held.ref);
    state = step(state, []);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    assert.equal(started.payload.targetUnitId, held.ref.id);
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 20);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 11);
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [8758, 8758, 10000, 8758]);

    state = update(state, host, setCapacityContribution({ id: "zero-block", group: null, value: [{ type: "ZERO" }] }));
    state = advanceTo(state, 48);
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [7516, 8758, 10000, 8758]);
});

test("Estelle's module reduces only physical damage strictly above half HP", () => {
    const { ref: host, state: initial } = setup({ module: { ...moduleY, level: 1 } });
    const full = host.get(initial).vitality.health.hp;
    assert.equal(hit(initial, host, 415, "PHYSICAL").value.application.hpLoss, 80);
    assert.equal(hit(initial, host, 100, "ARTS").value.application.hpLoss, 100);
    assert.equal(damage(initial, { source: null, target: host, nature: "LOSS",
        parameters: parameters(415, "PHYSICAL") }).value.application.hpLoss, 100);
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

test("CEN-X samples each target's blocking relationship, regardless of which ally holds it", () => {
    const ally = setup();
    const specter = placeOperator(ally.state, createSpecter(resolveSpecter({
        ...base, module: { id: "uniequip_002_ghost", level: 1 },
    }, tables)), [4, 0]);
    const held = target(specter.state, [1.5, 0], { blockable: { volume: 1, restrictions: [] } });
    const free = target(held.state, [5, 0], { blockable: { volume: 1, restrictions: [] } });
    const blockingEnemy = target(free.state, [5, 0], {
        blocker: { capacity: 1, rule: ground, restrictions: [], calculateOffset: blocking.calculateOffset },
    });
    const captive = spawn(blockingEnemy.state, {
        id: "captive", hooks: Hooks.empty(), side: { value: "ALLY" }, layer: { type: "GROUND" },
        vitality: vitality(1000), blockable: { volume: 1, restrictions: [] },
    }, [5.5, 0]);
    let state = blocking.acquire(captive.state, ally.ref, held.ref);
    state = blocking.acquire(state, blockingEnemy.ref, captive.ref);
    const attack = (target, nature = "DAMAGE") => damage(state, {
        source: specter.ref, target, nature, parameters: parameters(100, "PHYSICAL"),
    }).value.application.hpLoss;
    near(attack(held.ref), 110);
    near(attack(blockingEnemy.ref), 110);
    assert.equal(attack(free.ref), 100);
    assert.equal(attack(held.ref, "LOSS"), 100);
    state = blocking.release(state, [held.ref.get(state).blockable.relation]);
    assert.equal(attack(held.ref), 100);
});
