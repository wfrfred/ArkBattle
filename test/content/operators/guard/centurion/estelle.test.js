// Contract: [Content](../../../../../docs/architecture/content.md), [Targeting](../../../../../docs/architecture/targeting.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/estelle/unit.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, chargeAndActivate } from "../../../../helpers/scenario.js";
import { normal as normalSite } from "../../../../../dist/content/terrain/condition.js";
import { attribute } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_estell", level: 3 };
const position = [1, 0];
function setup(configuration = {}) {
    return placeOperator(battle([], { rows: 1, columns: 32, rngState: 0, siteCondition: normalSite }),
        create(resolve({ ...base, ...configuration }, tables)), position);
}
function enemy(state, position, taunt = 0, category = "DEFAULT") {
    return target(state, position, {
        targetable: { category, hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
    });
}
const hit = (state, target, power, type = "TRUE") => damage(state, { source: null, target, parameters: parameters(power, type) });

test("nearby enemy deaths heal Estelle during S2 while ordinary healing selection is locked", () => {
    const { state: initial, ref: host } = setup({ module: moduleY, potential: 5, skillIndex: 1 });
    const full = host.get(initial).vitality.health.hp;
    let state = hit(initial, host, full / 2).state;
    assert.equal(host.get(state).skill.sp.value, 11);
    state = chargeAndActivate(state, host, 9).state;
    assert.equal(resolveAttack(state, host.get(state)), (690 + 52) * 2.5);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);

    for (const [position, category, reason] of [
        [[4, 0], "DEFAULT", "DEATH"], [[1, 1], "DEVICE", "DEATH"], [[1, 1], "DEFAULT", "EXIT"],
    ]) {
        const target = enemy(state, position, 0, category);
        state = remove(target.state, target.ref, reason === "DEATH" ? { reason, killer: null } : { reason });
    }
    assert.equal(host.get(state).vitality.health.hp, full / 2);
    const nearby = enemy(state, [0, 1]);
    state = hit(nearby.state, nearby.ref, 10000).state;
    assert.equal(host.get(state).vitality.health.hp, full / 2 + full * 0.18);

    state = advanceTo(state, 451);
    assert.equal(resolveAttack(state, host.get(state)), 742);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), true);
});

test("Estelle death healing follows elite, potential and the independent Y talent upgrade", () => {
    assert.equal(resolve({ ...base, elite: 0, level: 45, skillLevel: 4 }, tables).healing, null);
    assert.equal(resolve({ ...base, elite: 1, level: 60, skillLevel: 7, potential: 5 }, tables).healing.ratio, 0.09);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 1 } }, tables).healing.ratio, 0.12);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 2 } }, tables).healing.ratio, 0.14);
});
