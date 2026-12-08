// Contract: [Aosta](../../../../../docs/content/operators/sniper/spreadshooter/aosta.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, advanceUntil, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/sniper/spreadshooter/aosta/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/spreadshooter/aosta/unit.js";
import { isBound } from "../../../../../dist/core/effects/abnormal/index.js";
import { blockerOf } from "../../../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10,
    module: {id: "uniequip_002_aosta", level: 3} };

function damageOf(state, type) {
    return state.events.find(e => e.type === "DAMAGE" && e.damageType === type);
}

test("Bleeding skips blocked pulses, refreshes from Shadow Spikes and survives withdrawal", () => {
    const p = resolve(configuration, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const victim = target(source.state, [1, 1], { blockable: { volume: 1, restrictions: [] } });
    let state = advanceUntil(victim.state, s => damageOf(s, "PHYSICAL"), 100);
    const hitTick = state.tick;

    assert.equal(blockerOf(state, victim.ref), source.ref);
    state = advanceTo(state, hitTick + 30);
    assert.equal(damageOf(state, "ARTS"), undefined);

    state = update(state, source.ref, blocker.setCapacityContribution({
        id: "test/unblock", group: null, value: [{ type: "ZERO" }],
    }));
    assert.equal(blockerOf(state, victim.ref), undefined);
    const active = chargeAndActivate(state, source.ref, 100);
    state = advanceUntil(active.state, s => damageOf(s, "PHYSICAL"), 100);
    const attack = resolveAttack(state, source.ref.get(state));
    assert.equal(isBound(state, victim.ref), true);
    near(damageOf(state, "PHYSICAL").amount, attack * p.trait.scale);

    state = remove(state, source.ref, {reason: "RETREAT"});
    state = advanceTo(state, hitTick + 90);
    near(damageOf(state, "ARTS").amount, attack * p.talent.scale * p.skill.talentScale);

    const p2 = resolve({...configuration, module: null, skillIndex: 0}, tables);
    const other = placeOperator(state, create(p2), [0, 1]);
    state = advanceUntil(other.state, s => damageOf(s, "PHYSICAL"), 40);
    state = advanceTo(state, hitTick + 120);
    near(damageOf(state, "ARTS").amount, attack * p2.talent.scale);
});
