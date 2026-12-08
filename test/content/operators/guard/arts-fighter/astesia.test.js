// Contract: [Astesia](../../../../../docs/content/operators/guard/arts-fighter/astesia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/arts-fighter/astesia/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";

const base = {elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 0, skillLevel: 10, module: null};

test("Astesia gains capped deployment-time stacks, with the module's defense bonus per stack", () => {
    const parameters = resolve({...base, module: { id: "uniequip_002_astesi", level: 3 }}, tables);
    const definition = create(parameters);
    const host = placeOperator(battle(), definition, [1, 1]);
    const {interval, maxStacks, speed, defense} = parameters.talent;
    const attributes = parameters.attributes;
    let state = advanceTo(host.state, interval - 1);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed);
    state = advanceTo(state, interval);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed + speed);
    near(resolveDefense(state, host.ref.get(state)), attributes.defense * (1 + defense));

    state = advanceTo(state, (maxStacks + 1) * interval);
    assert.equal(resolveSpeed(host.ref.get(state)), attributes.attackSpeed + speed * maxStacks);
    near(resolveDefense(state, host.ref.get(state)), attributes.defense * (1 + defense * maxStacks));
    state = remove(state, host.ref, { reason: "RETREAT" });
    const redeployed = placeOperator(state, definition, [1, 1]);
    assert.equal(resolveSpeed(redeployed.ref.get(redeployed.state)), attributes.attackSpeed);
});

test("Astesia S2 raises blocking capacity and attacks blocked targets before filling the remaining slots", () => {
    const parameters = resolve({...base, skillIndex: 1}, tables);
    const host = placeOperator(battle(), create(parameters), [1, 1]);
    const blocked = target(host.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const inRange = target(blocked.state, [2, 1]);
    const outsideRange = target(inRange.state, [3, 1]);

    let state = blocking.acquire(outsideRange.state, host.ref, blocked.ref);
    const activated = chargeAndActivate(state, host.ref, parameters.skill.cost);
    state = activated.state;
    assert.equal(blocker.resolveCapacity(host.ref.get(state).definition.blocker, host.ref.get(state).blocker), 2);
    state = advanceUntil(state, current => current.events.some(event => event.type === "DAMAGE"), 40);

    assert.deepEqual(state.events.filter(event => event.type === "DAMAGE").map(event => event.targetUnitId), [blocked.ref.id, inRange.ref.id]);
    assert.equal(outsideRange.ref.get(state).vitality.health.hp, 10000);
    state = skills.finish(state, activated.value);
    assert.equal(blocker.resolveCapacity(host.ref.get(state).definition.blocker, host.ref.get(state).blocker), 1);
});
