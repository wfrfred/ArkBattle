// Contract: [Primal Protector](../../../../../../../docs/content/operators/defender/primal-protector/README.md#分支验收).
import { test } from "node:test";
import { elemental } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolve } from "../../../../../dist/content/operators/defender/primal-protector/yu/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/primal-protector/yu/unit.js";

test("PRP-X uses the EP source's block even when another ally hits a distant enemy", () => {
    const config = resolve({
        elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 2, skillLevel: 10,
        module: { id: "uniequip_002_yu", level: 1 },
    }, tables);
    const host = placeOperator(battle(), create(config), [2, 1]);
    const ally = target(host.state, [0, 0], { side: { value: "ALLY" } });
    const enemy = target(ally.state, [7, 1], { elemental: elemental(enemyBursts) });
    const active = advanceTo(chargeAndRequest(enemy.state, host.ref, 100), 49);
    const contact = target(active, [2, 1], { blockable: { volume: 1, restrictions: [] } });
    const blocked = acquire(contact.state, host.ref, contact.ref);
    const burn = state => {
        const hit = damage(state, {
            source: ally.ref, target: enemy.ref, attackHit: null, parameters: parameters(100, "ARTS"),
        });
        return 1000 - enemy.ref.get(hit.state).elemental.ep.BURN;
    };
    const power = resolveAttack(active, host.ref.get(active)) * 0.1;
    near(burn(contact.state), power);
    near(burn(blocked), power * 1.15);
});
