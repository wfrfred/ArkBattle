// Contract: [Fighter](../../../../../../../docs/content/operators/guard/fighter/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/fighter/mountain/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/fighter/mountain/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";

test("FGT-Y includes both endpoints and reactivates immediately at half health", () => {
    const p = resolve(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_002_f12yin", level: 1 },
        },
        tables,
    );
    const definition = create({ ...p, attributes: { ...p.attributes, maxHp: 2000 } });
    const { state: initial, ref } = placeOperator(battle(), definition, [1, 1]);
    let state = initial;
    const speeds = [resolveSpeed(ref.get(state))];
    for (const hp of [999, 1000, 1001, 999, 1000]) {
        const delta = hp - ref.get(state).vitality.health.hp;
        state = step(
            applyAdjustment(state, { source: null, target: ref, killer: null, delta }).state,
            [],
        );
        speeds.push(resolveSpeed(ref.get(state)));
    }
    assert.deepEqual(speeds, [110, 100, 110, 110, 100, 110]);
});
