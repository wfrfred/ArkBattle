// Contract: [Melantha](../../../../../../../docs/content/operators/guard/dreadnought/melantha.md).
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { chargeAndActivate, deployOperator, near, placeOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import * as melantha from "../../../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { queryUnit } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";

test("Melantha's card grants her attack talent once and S1 adds its own multiplier", () => {
    const p = resolve({
        elite: 1, level: 55, potential: 6, trust: 100, skillIndex: 0, skillLevel: 7, module: null,
    }, tables);
    const base = p.attributes.attack;
    const direct = placeOperator(battle(), melantha.create(p), [1, 0]);
    near(resolveAttack(direct.state, direct.ref.get(direct.state)), base);

    const { initial, card, state, ref } = deployOperator(melantha, p, [1, 0]);
    near(queryUnit(initial, card, resolveAttack), base * 1.08);
    near(resolveAttack(state, ref.get(state)), base * 1.08);

    const active = chargeAndActivate(state, ref, p.s1.sp.cost.default);
    near(resolveAttack(active.state, ref.get(active.state)), base * (1 + 0.08 + 0.5));
    const ended = finish(active.state, active.value);
    near(resolveAttack(ended, ref.get(ended)), base * 1.08);
});
