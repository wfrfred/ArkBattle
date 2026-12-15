// Contract: [咒愈师](../../../../../../../docs/content/operators/medic/incantation-medic/README.md)
import assert from "node:assert/strict";
import { test } from "node:test";
import { vitality } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceUntil, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { barrier } from "../../../../../dist/core/effects/protection/index.js";
import { resolve } from "../../../../../dist/content/operators/medic/incantation-medic/amiya/parameters.js";
import * as unit from "../../../../../dist/content/operators/medic/incantation-medic/amiya/unit.js";

test("INC-X heals from damage after the barrier but before overkill is clipped", () => {
    const p = resolve(
        {
            elite: 2,
            level: 80,
            potential: 6,
            trust: 100,
            skillIndex: 0,
            skillLevel: 10,
            module: { id: "uniequip_002_amiya3", level: 1 },
        },
        tables,
    );
    const host = deployOperator(unit, p, [1, 1]);
    const injured = applyAdjustment(host.state, {
        source: null,
        killer: null,
        target: host.ref,
        delta: -800,
    });
    const enemy = target(injured.state, [3, 1], { vitality: vitality(1) });
    const shielded = install(enemy.state, enemy.ref, barrier(200), effectInitial);
    const state = advanceUntil(shielded.state, (s) => !enemy.ref.get(s), 60);
    const heal = state.events.find((event) => event.type === "HEAL");
    assert.equal(heal.targetUnitId, host.ref.id);
    near(heal.amount, (p.attributes.attack - 200) * 0.6);
});
