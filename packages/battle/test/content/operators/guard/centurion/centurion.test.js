// Contract: [Estelle](../../../../../../../docs/content/operators/guard/centurion/estelle.md), [Specter](../../../../../../../docs/content/operators/guard/centurion/specter.md), [Varkis](../../../../../../../docs/content/operators/guard/centurion/varkis.md).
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
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, advanceUntil, near } from "../../../../helpers/scenario.js";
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
const hit = (state, target, power, type = "TRUE") => damage(state, { attackHit: null, source: null, target, parameters: parameters(power, type) });

test("Centurion prioritizes blocked targets, fills by creation order, and keeps at least one target", () => {
    const { ref: host, state: initial } = setup();
    let state = initial;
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
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [9310, 9310, 10000, 9310]);

    state = update(state, host, setCapacityContribution({ id: "zero-block", group: null, value: [{ type: "ZERO" }] }));
    state = advanceTo(state, 48);
    assert.deepEqual(enemies.map(ref => ref.get(state).vitality.health.hp), [8620, 9310, 10000, 9310]);
});

test("CEN-Y reduces only physical damage strictly above half HP", () => {
    const { ref: host, state: initial } = setup({ module: { ...moduleY, level: 1 } });
    const full = host.get(initial).vitality.health.hp;
    assert.equal(hit(initial, host, 415, "PHYSICAL").value.application.hpLoss, 80);
    assert.equal(hit(initial, host, 100, "ARTS").value.application.hpLoss, 100);
    assert.equal(damage(initial, { attackHit: null, source: null, target: host, nature: "LOSS",
        parameters: parameters(415, "PHYSICAL") }).value.application.hpLoss, 100);
    assert.equal(applyAdjustment(initial, { source: null, target: host, killer: null, delta: -100 }).value.received.amount, 100);

    const half = hit(initial, host, full / 2).state;
    assert.equal(hit(half, host, 415, "PHYSICAL").value.application.hpLoss, 100);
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
    const attack = (target, nature = "DAMAGE") => damage(state, { attackHit: null,
        source: specter.ref, target, nature, parameters: parameters(100, "PHYSICAL"),
    }).value.application.hpLoss;
    near(attack(held.ref), 110);
    near(attack(blockingEnemy.ref), 110);
    assert.equal(attack(free.ref), 100);
    assert.equal(attack(held.ref, "LOSS"), 100);
    state = blocking.release(state, [held.ref.get(state).blockable.relation]);
    assert.equal(attack(held.ref), 100);
});
