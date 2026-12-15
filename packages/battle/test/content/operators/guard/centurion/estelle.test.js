// Contract: [Estelle](../../../../../../../docs/content/operators/guard/centurion/estelle.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/estelle/unit.js";
import * as targeting from "../../../../../dist/core/battle/targeting/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil, chargeAndActivate, near } from "../../../../helpers/scenario.js";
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
const hit = (state, target, power, type = "TRUE") => damage(state, { attackHit: null, source: null, target, parameters: parameters(power, type) });

test("nearby enemy deaths heal Estelle during S2 while ordinary healing selection is locked", () => {
    const { state: initial, ref: host } = setup({ module: moduleY, potential: 5, skillIndex: 1 });
    const full = host.get(initial).vitality.health.hp;
    const attack = resolveAttack(initial, host.get(initial));
    let state = hit(initial, host, full / 2).state;
    state = chargeAndActivate(state, host, 9).state;
    near(resolveAttack(state, host.get(state)), attack * 2.5);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), false);

    const distant = enemy(state, [4, 0]);
    state = hit(distant.state, distant.ref, 10000).state;
    assert.equal(host.get(state).vitality.health.hp, full / 2);
    const nearby = enemy(state, [0, 1]);
    state = hit(nearby.state, nearby.ref, 10000).state;
    assert.equal(host.get(state).vitality.health.hp, full / 2 + full * 0.18);

    state = advanceUntil(state, current => host.get(current).skill.activation === null, 500);
    near(resolveAttack(state, host.get(state)), attack);
    assert.equal(targeting.healing(host.get(state))(state)(host.get(state)), true);
});
