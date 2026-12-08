// Contract: [初雪](../../../../../docs/content/operators/supporter/hexer/pramanix.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/supporter/hexer/pramanix/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/hexer/pramanix/unit.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("UMD-X attaches its timed attack weakening to an actual hit", () => {
    const p = resolve({ elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10,
        module: { id: "uniequip_002_slbell", level: 1 } }, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const enemy = target(source.state, [3, 1]);
    let state = advanceUntil(enemy.state, current => enemy.ref.get(current).vitality.health.hp < 10000, 80);
    near(resolveAttack(state, enemy.ref.get(state)), 10 * (1 + p.module.reduction));
    state = retreat(state, source.ref);
    state = advanceTo(state, state.tick + p.module.durationTicks + 1);
    assert.equal(resolveAttack(state, enemy.ref.get(state)), 10);
});
