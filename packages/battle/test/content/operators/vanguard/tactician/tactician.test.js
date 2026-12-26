// Contract: [战术家](../../../../../../../docs/content/operators/vanguard/tactician/README.md).
import { account, player } from "../../../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import { redeploy, retreat, slot } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { acquire, blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { createRequest, formula, output } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { at } from "../../../../../dist/core/battlefield/occupancy.js";
import { canRetreat } from "../../../../../dist/core/unit/capability/deployable/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { create } from "../../../../../dist/content/operators/vanguard/tactician/mitm/unit.js";
import * as vigil from "../../../../../dist/content/operators/vanguard/tactician/vigil/unit.js";
import { resolve as resolveVigil, tokenId } from "../../../../../dist/content/operators/vanguard/tactician/vigil/parameters.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, deployOperator, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { deploy, mod, request, setup, wrecks } from "./scenario.js";

test("one oriented rally site consumes no DP or slots, retains its identity through defeat, refill and retreat, and departs with its owner", () => {
    let { initial, state, owner, ownerCard, tokenCard, p } = setup();
    assert.equal(tokenCard.get(initial).supply.stock, 0);
    assert.equal(cards.canDeploy(initial, request(tokenCard, [3, 1])), false);
    assert.equal(tokenCard.get(state).supply.stock, 1);
    for (const denied of [request(tokenCard, [1, 1]), request(tokenCard, [3, 1], "RIGHT")]) {
        assert.equal(cards.canDeploy(state, denied), false);
        assert.equal(cards.deploy(state, denied), state);
    }
    const dp = account(state).dp.balance;
    const placed = deploy(state, tokenCard, [3, 1]);
    const car = placed.value;
    state = placed.state;
    assert.equal(account(state).dp.balance, dp);
    assert.equal(slot.remaining(state, player(state)), 0);
    assert.equal(tokenCard.get(state).supply.stock, 0);
    assert.ok(tokenCard.get(state).supply.cooldown > 0);
    const moved = redeploy(state, owner, [2, 1], "LEFT", "SELF");
    assert.ok(moved.value);
    assert.equal(tokenCard.get(moved.state).supply.cooldown, 0);
    assert.equal(cards.canDeploy(moved.state, request(tokenCard, [1, 1])), true);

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
    state = retreat(state, car);
    assert.equal(car.get(state).targetable.category, "DEVICE");
    state = retreat(state, owner);
    assert.equal(car.get(state), undefined);
    assert.equal(wrecks(state).length, 0);
    state = advanceTo(state, state.tick + ownerCard.get(state).supply.cooldown);
    const redeployed = deploy(state, ownerCard, [2, 1], "LEFT");
    state = redeployed.state;
    assert.equal(tokenCard.get(state).supply.stock, 1);
    assert.equal(cards.isInHand(state, tokenCard.get(state)), true);
    assert.ok(cards.positions(state, tokenCard).some(([x, y]) => x === 1 && y === 1));

    state = retreat(state, redeployed.value);
    const unused = tokenCard.get(state);
    assert.equal(unused.supply.stock, 1);
    assert.equal(cards.isEligible(state, unused), false);
    assert.equal(cards.isListed(state, unused), false);
    assert.equal(cards.isInHand(state, unused), false);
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
    const calculate = (source) => {
        const request = createRequest({
            attackHit: null, source, target: enemy.ref, applyWay: "RANGED",
            parameters: { type: "PHYSICAL", attack: { power: 100 } },
        });
        return output(formula(state, request, request.source)).value.initial.amount;
    };
    near(calculate(owner), 165);
    near(calculate(other.ref), 100);
    state = retreat(state, car);
    assert.equal(blockerOf(state, enemy.ref), undefined);
    assert.equal(resolveTaunt(state, enemy.ref.get(state)), 0);
    near(calculate(owner), 100);
});

test("TAC-X reduces only incoming damage from the reinforcement's own blockee", () => {
    const config = resolveVigil({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: { id: "uniequip_002_vigil", level: 1 },
    }, tables);
    const owner = deployOperator(vigil, config, [2, 1]);
    const card = cards.all(owner.state, player(owner.state)).find(card => card.unitDefinition.id === tokenId);
    const wolf = deploy(owner.state, card.ref, [3, 1]);
    const enemy = target(wolf.state, [3.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const loss = state => damage(state, {
        source: enemy.ref, target: wolf.value, attackHit: null, parameters: parameters(100, "TRUE"),
    }).value.application.hpLoss;

    near(loss(enemy.state), 100);
    near(loss(acquire(enemy.state, wolf.value, enemy.ref)), 85);
});
