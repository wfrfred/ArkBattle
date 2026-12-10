// Contract: [Tactician](../../../../../docs/content/operators/vanguard/tactician/mitm.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { retreat, slot } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { contains } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { calculateDamage, createRequest } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { canRetreat } from "../../../../../dist/core/unit/capability/deployable/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { create } from "../../../../../dist/content/operators/vanguard/tactician/mitm/unit.js";
import { advanceTo, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deploy, mod, request, setup, wrecks } from "./scenario.js";

test("one oriented rally site consumes no DP or slots, retains its identity through defeat, refill and retreat, and departs with its owner", () => {
    let { state, owner, ownerCard, tokenCard, p } = setup();
    assert.ok(cards.positions(state, tokenCard).some(([x, y]) => x === 3 && y === 1));
    assert.equal(cards.canDeploy(state, request(tokenCard, [1, 1])), false);
    assert.equal(cards.canDeploy(state, request(tokenCard, [3, 1], "RIGHT")), false);
    const dp = state.deployment.dp.balance;
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    state = placed.state;
    assert.equal(state.deployment.dp.balance, dp);
    assert.equal(slot.remaining(state), 0);
    assert.equal(tokenCard.get(state).supply.stock, 0);
    assert.deepEqual(cards.positions(state, tokenCard), []);
    const history = state.deployment.history;

    state = damage(state, { attackHit: null, source: null, target: car, parameters: parameters(100000, "TRUE") }).state;
    assert.equal(car.get(state).targetable.category, "DEVICE");
    assert.equal(car.get(state).vitality.health.hp, 1);
    assert.equal(resolveCapacity(car.get(state).definition.blocker, car.get(state).blocker), 0);
    assert.equal(canRetreat(state, car), false);
    assert.equal(at(state.battlefield, [3, 1]).occupant, car);
    assert.equal(tokenCard.get(state).units[0], car);
    const death = state.tick;
    state = advanceTo(state, death + p.car.refreshTicks);
    assert.equal(car.get(state).targetable.category, "DEVICE");
    state = step(state, []);
    assert.equal(car.get(state).targetable.category, "DEFAULT");
    assert.equal(car.get(state).vitality.health.hp, p.car.attributes.maxHp);
    assert.equal(state.deployment.history, history);
    state = retreat(state, car);
    assert.equal(car.get(state).targetable.category, "DEVICE");
    state = retreat(state, owner);
    assert.equal(car.get(state), undefined);
    assert.equal(wrecks(state).length, 0);
    assert.equal(tokenCard.get(state).supply.stock, 0);
    state = advanceTo(state, state.tick + ownerCard.get(state).supply.cooldown);
    assert.equal(wrecks(state).length, 0);
    const returned = deploy(state, ownerCard, [2, 1], "LEFT");
    state = returned.state;
    assert.equal(tokenCard.get(state).supply.stock, 1);
    assert.equal(contains(state, tokenCard), true);
    assert.ok(cards.positions(state, tokenCard).some(([x, y]) => x === 1 && y === 1));
    state = retreat(state, returned.value);
    assert.equal(tokenCard.get(state).supply.stock, 1);
    assert.equal(contains(state, tokenCard), false);
});

test("TAC-Y increases the target's taunt while blocked and only its own owner receives the damage multiplier", () => {
    let { state, owner, tokenCard, p } = setup({ module: mod });
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    const other = placeOperator(placed.state, create(p), [6, 1]);
    const enemy = target(other.state, [3, 1], { blockable: { volume: 1, restrictions: [] } });
    state = step(enemy.state, []);
    assert.equal(blockerOf(state, enemy.ref), car);
    assert.equal(resolveTaunt(state, enemy.ref.get(state)), 1);
    const calculate = (source) => calculateDamage(state, createRequest({
        attackHit: null, source, target: enemy.ref, applyWay: "RANGED",
        parameters: { type: "PHYSICAL", attack: { power: 100 } },
    }), null).value.amount;
    near(calculate(owner), 165);
    near(calculate(other.ref), 100);
    state = retreat(state, car);
    assert.equal(blockerOf(state, enemy.ref), undefined);
    assert.equal(resolveTaunt(state, enemy.ref.get(state)), 0);
    near(calculate(owner), 100);
});
