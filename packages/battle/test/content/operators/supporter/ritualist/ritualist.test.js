// Contract: [巫役](../../../../../../../docs/content/operators/supporter/ritualist/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { elemental } from "../../../../helpers/attribute.js";
import { target, placeOperator, advanceTo, near } from "../../../../helpers/scenario.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { resolve } from "../../../../../dist/content/operators/supporter/ritualist/tragodia/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/ritualist/tragodia/unit.js";

test("RIT-X boosts elite EP alone on a single airborne arts hit", () => {
    const params = resolve(
        {
            elite: 2,
            level: 90,
            trust: 100,
            potential: 1,
            module: { id: "uniequip_002_phatm2", level: 1 },
            skillIndex: 1,
            skillLevel: 10,
        },
        tables,
    );
    const host = placeOperator(battle(), create(params), [1, 1]);
    const air = target(host.state, [2, 1], {
        layer: { type: "AIR" },
        rank: { value: "ELITE" },
        elemental: elemental(enemyBursts),
    });
    const ground = target(air.state, [3, 1], { elemental: elemental(enemyBursts) });
    const state = advanceTo(ground.state, 16);
    const atk = params.attributes.attack;
    near(air.ref.get(state).vitality.health.hp, 10000 - atk);
    near(air.ref.get(state).elemental.ep.NEURAL, 1000 - atk * 0.3 * 1.18);
    assert.equal(ground.ref.get(state).vitality.health.hp, 10000);
    near(ground.ref.get(state).elemental.ep.NEURAL, 1000 - atk * 0.2);
});
