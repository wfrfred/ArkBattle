// Contract: [Bubble](../../../../../docs/content/operators/defender/protector/bubble.md), [Content](../../../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/protector/bubble/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/protector/bubble/parameters.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { tables } from "../../../../helpers/tables.js";
import { spawn } from "../../../../helpers/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { target, near, chargeAndActivate } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const blockable = { volume: 1, restrictions: [] };
function setup(module = null) {
    const config = resolve({ ...profile, module }, tables);
    const placed = spawn(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }), create(config), [0.5, 0.5], {
        occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" },
    });
    const first = target(placed.state, [0.9, 0.5], { blockable });
    return { state: first.state, host: placed.ref, first: first.ref, base: config.attributes.defense };
}

test("PRO-X defense applies once while blocking any enemy, and combines additively with Bubble S1", () => {
    const ordinary = setup();
    const held = blocking.acquire(ordinary.state, ordinary.host, ordinary.first);
    near(resolveDefense(held, ordinary.host.get(held)), ordinary.base);

    const { state: initial, host, first, base } = setup({ id: "uniequip_002_bubble", level: 3 });
    near(resolveDefense(initial, host.get(initial)), base);
    let state = blocking.acquire(initial, host, first);
    near(resolveDefense(state, host.get(state)), base * 1.2);

    const second = target(state, [0.9, 0.5], { blockable });
    state = blocking.acquire(second.state, host, second.ref);
    assert.equal(blocking.blocked(state, host).length, 2);
    near(resolveDefense(state, host.get(state)), base * 1.2);

    const started = actions.start(state, actions.ref(host.get(state).action.actions.get("normal-attack")));
    assert.ok(started.value);
    const active = chargeAndActivate(started.state, host, 100);
    state = active.state;
    assert.equal(started.value.get(state)?.lifecycle, "ACTIVE");
    near(resolveDefense(state, host.get(state)), base * 2);
    state = blocking.release(state, blocking.relations(state, first));
    near(resolveDefense(state, host.get(state)), base * 2);
    state = blocking.release(state, blocking.relations(state, second.ref));
    near(resolveDefense(state, host.get(state)), base * 1.8);
    state = skills.finish(state, active.value);
    near(resolveDefense(state, host.get(state)), base);
});
