// Contract: [青枳](../../../../../../../docs/content/operators/vanguard/pioneer/poncirus.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/vanguard/pioneer/poncirus/parameters.js";
import { create } from "../../../../../dist/content/operators/vanguard/pioneer/poncirus/unit.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { battle, account } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndActivate, near, placeOperator } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const maxHp = (self) => resolveMaxHp(self.definition.vitality, self.vitality);

test("the residence talent raises maximum HP after a full stay and restarts on a fresh deployment", () => {
    const p = resolve({ ...profile, module: { id: "uniequip_002_buildr", level: 3 } }, tables);
    const definition = create(p);
    const first = placeOperator(battle(), definition, [1, 1]);
    let state = advanceTo(first.state, p.talent.waitTicks);
    near(maxHp(first.ref.get(state)), p.attributes.maxHp);
    state = advanceTo(state, state.tick + 1);
    near(maxHp(first.ref.get(state)), p.attributes.maxHp * (1 + p.talent.maxHp));
    state = retreat(state, first.ref);
    const second = placeOperator(state, definition, [1, 1]);
    near(maxHp(second.ref.get(second.state)), p.attributes.maxHp);
});

test("S2 grants immediate DP twice and only its second activation becomes permanent with periodic DP", () => {
    const p = resolve(profile, tables);
    const { state: initial, ref } = placeOperator(battle(), create(p), [1, 1]);
    let state = chargeAndActivate(initial, ref, p.skill.sp.cost.default).state;
    assert.equal(account(state).dp.balance, p.skill.dp);
    state = advanceTo(state, state.tick + p.skill.durationTicks + 1);
    assert.equal(ref.get(state).skill.activation, null);
    assert.equal(account(state).dp.balance, p.skill.dp);

    state = chargeAndActivate(state, ref, p.skill.sp.cost.default).state;
    const start = state.tick;
    assert.equal(account(state).dp.balance, p.skill.dp * 2);
    assert.equal(ref.get(state).skill.activation.duration.type, "INFINITE");
    state = advanceTo(state, start + p.skill.intervalTicks);
    assert.equal(account(state).dp.balance, p.skill.dp * 2);
    state = advanceTo(state, state.tick + 1);
    assert.equal(account(state).dp.balance, p.skill.dp * 2 + p.skill.additionalDp);
    state = advanceTo(state, state.tick + p.skill.intervalTicks);
    assert.equal(account(state).dp.balance, p.skill.dp * 2 + 2 * p.skill.additionalDp);
});
