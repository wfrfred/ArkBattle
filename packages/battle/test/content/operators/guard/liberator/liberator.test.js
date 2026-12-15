// Contract: [Liberator](../../../../../../../docs/content/operators/guard/liberator/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { queryUnit } from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { advanceTo, near, target } from "../../../../helpers/scenario.js";
import { activate, deploy } from "./scenario.js";

function capacity(unit) {
    return blocker.resolveCapacity(unit.definition.blocker, unit.blocker);
}

test("idle Liberators cannot block or attack and LIB-X seeds only the first charge", () => {
    const { initial, card, state, ref, base } = deploy(0);
    assert.equal(queryUnit(initial, card, (_, unit) => capacity(unit)), 0);
    const reinforced = update(state, ref, blocker.setCapacityContribution({
        id: "ally", group: null, value: [{ type: "ADD", value: 1 }],
    }));
    const enemy = target(reinforced, [2, 1]);
    const attack = battle => resolveAttack(battle, ref.get(battle));
    assert.equal(capacity(ref.get(enemy.state)), 0);
    near(attack(advanceTo(enemy.state, 29)), base * 2);
    const charged = advanceTo(enemy.state, 30);
    near(attack(charged), base * 2.05);
    assert.equal(enemy.ref.get(charged).vitality.health.hp, 10000);
    const active = activate(charged, ref);
    assert.equal(capacity(ref.get(active)), 4);
    const frozen = advanceTo(active, 61);
    near(attack(frozen), base * 2.05);
    const ended = finish(frozen, ref.get(frozen).skill.activation.ref);
    assert.equal(capacity(ref.get(ended)), 0);
    near(attack(ended), base * 2.05);
    near(attack(advanceTo(ended, 90)), base * 1.05);
});
