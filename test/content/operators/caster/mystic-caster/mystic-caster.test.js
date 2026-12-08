// Contract: [Mystic caster charge](../../../../../docs/content/operators/caster/mystic-caster/indigo.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, chargeAndActivate, placeOperator } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { update } from "../../../../../dist/core/unit/index.js";

const profile = { elite: 2, level: 70, skillIndex: 0, skillLevel: 10, potential: 1, trust: 100, module: null };

test("Indigo stores energy without accumulating fractional attack interval delay", () => {
    const parameters = resolve(profile, tables);
    const source = placeOperator(battle([], { rngState: 7 }), create(parameters), [1, 1]);
    let state = chargeAndActivate(source.state, source.ref, 100).state;
    const unit = source.ref.get(state);
    const speed = actions.resolveBaseInterval(unit) * 100 / 20.5;
    state = update(state, source.ref, actions.setSpeedContribution({
        id: "fractional-cadence", group: null,
        value: [modifier({ addition: speed - actions.resolveSpeed(unit) })],
    }));

    const energy = (battle) => source.ref.get(battle).action.actions.get("indigo/charge").state.energy;
    const acquiredAt = [];
    for (let expected = 1; expected <= 3; expected++) {
        state = advanceUntil(state, (battle) => energy(battle) === expected, 110);
        acquiredAt.push(state.tick);
    }
    assert.deepEqual(acquiredAt, [13, 34, 54]);
    state = advanceTo(state, state.tick + 25);
    assert.equal(energy(state), 3);
    assert.equal(actions.hasExecution(state, source.ref, null), false);
});
