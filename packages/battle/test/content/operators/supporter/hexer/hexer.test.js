// Contract: [削弱者](../../../../../../../docs/content/operators/supporter/hexer/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as gnosis from "../../../../../dist/content/operators/supporter/hexer/gnosis/parameters.js";
import { create as createGnosis } from "../../../../../dist/content/operators/supporter/hexer/gnosis/unit.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolve } from "../../../../../dist/content/operators/supporter/hexer/pramanix/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/hexer/pramanix/unit.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("UMD-X attaches its timed attack weakening to an actual hit", () => {
    const p = resolve(
        {
            elite: 2,
            level: 80,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_002_slbell", level: 1 },
        },
        tables,
    );
    const source = placeOperator(battle(), create(p), [2, 1]);
    const enemy = target(source.state, [3, 1]);
    let state = advanceUntil(
        enemy.state,
        (current) => enemy.ref.get(current).vitality.health.hp < 10000,
        80,
    );
    near(resolveAttack(state, enemy.ref.get(state)), 10 * (1 - p.module.reduction));
    state = retreat(state, source.ref);
    state = advanceTo(state, state.tick + p.module.durationTicks + 1);
    assert.equal(resolveAttack(state, enemy.ref.get(state)), 10);
});

test("UMD-Y grants one natural recovery bonus until the last elite or boss leaves", () => {
    const p = gnosis.resolve(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex: 1,
            skillLevel: 10,
            module: { id: "uniequip_003_gnosis", level: 1 },
        },
        tables,
    );
    const source = placeOperator(battle(), createGnosis(p), [2, 1]);
    const ordinary = target(source.state, [3, 1]);
    const elite = target(ordinary.state, [3, 0], {
        rank: { value: "ELITE" },
        layer: { type: "AIR" },
    });
    const boss = target(elite.state, [4, 1], { rank: { value: "BOSS" } });
    const speed = (state) => resolveRecoverySpeed(state, source.ref.get(state));
    let state = advanceTo(boss.state, 2);
    near(speed(state), 1.25);
    state = advanceTo(update(state, boss.ref, setPosition([7, 1])), 4);
    near(speed(state), 1.25);
    state = advanceTo(update(state, elite.ref, setPosition([7, 0])), 6);
    near(speed(state), 1);
});
