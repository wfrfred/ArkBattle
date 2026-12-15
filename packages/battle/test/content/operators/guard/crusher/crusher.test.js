// Contract: [Crusher](../../../../../../../docs/content/operators/guard/crusher/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { resolve } from "../../../../../dist/content/operators/guard/crusher/ulpianus/parameters.js";
import * as ulpianus from "../../../../../dist/content/operators/guard/crusher/ulpianus/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

test("Crushers fill the remaining block budget by hatred and Y scales only the blocked hit after DEF", () => {
    const p = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10,
        module: { id: "uniequip_003_ulpia", level: 1 },
    }, tables);
    const actor = deployOperator(ulpianus, p, [1, 1]);
    const defense = 500;
    const health = vitality(10000, { defense: attribute(defense) });
    const first = target(actor.state, [2, 1]);
    const priority = target(first.state, [2, 1], {
        vitality: health, targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    const held = target(priority.state, [1.4, 1], {
        vitality: health, blockable: { volume: 1, restrictions: [] },
    });
    const blocked = acquire(held.state, actor.ref, held.ref);
    const result = advanceUntil(blocked, state => state.events.some(event => event.type === "DAMAGE"), 30);
    const amount = enemy => 10000 - enemy.ref.get(result).vitality.health.hp;
    near(amount(held), (p.attributes.attack - defense) * 1.1);
    near(amount(priority), p.attributes.attack - defense);
    assert.equal(amount(first), 0);
});
