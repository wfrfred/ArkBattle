// Contract: [青枳](../../../../../../../docs/content/operators/vanguard/pioneer/poncirus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/vanguard/pioneer/poncirus/parameters.js";
import { create } from "../../../../../dist/content/operators/vanguard/pioneer/poncirus/unit.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveDefense } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../../helpers/battle.js";
import { near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("SOL-X raises attack and defense once while blocking, and clears on the last release", () => {
    const p = resolve({ elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: { id: "uniequip_002_buildr", level: 1 } }, tables);
    const host = placeOperator(battle(), create(p), [1, 1]);
    const a = target(host.state, [1.3, 1], { blockable: { volume: 1, restrictions: [] } });
    const b = target(a.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    const check = (state, active) => {
        const self = host.ref.get(state);
        near(resolveAttack(state, self), p.attributes.attack * (1 + (active ? p.module.attack : 0)));
        near(resolveDefense(state, self), p.attributes.defense * (1 + (active ? p.module.defense : 0)));
    };
    let state = b.state;
    check(state, false);
    state = blocking.acquire(state, host.ref, a.ref);
    state = blocking.acquire(state, host.ref, b.ref);
    assert.equal(host.ref.get(state).blocker.relations.length, 2);
    check(state, true);
    state = blocking.release(state, [host.ref.get(state).blocker.relations[0]]);
    check(state, true);
    state = blocking.release(state, host.ref.get(state).blocker.relations);
    check(state, false);
});
