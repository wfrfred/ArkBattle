// Contract: [诗怀雅](../../../../../docs/content/operators/guard/instructor/swire.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { advanceTo, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/guard/instructor/swire/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/instructor/swire/unit.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { update } from "../../../../../dist/core/unit/index.js";

const configuration = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
function ally(state, position, placement) {
    return target(state, position, {
        side: { value: "ALLY" },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement,
            retreatRestrictions: [{ id: "preplaced", group: null, value: { allows: () => false } }],
            refund: null,
        },
    }, { occupancy: { tile: position, direction: null } });
}
const attack = (state, host) => resolveAttack(state, host.get(state));
const relocate = (state, ref, position) => update(update(state, ref, disappear()), ref, appear(position));

test("Guidance affects other nearby melee deployment types and S1 enlarges only its contact field", () => {
    const p = resolve(configuration, tables);
    const source = placeOperator(battle([], { rows: 5, columns: 10 }), create(p), [3, 2]);
    const melee = ally(source.state, [3, 1], "MELEE");
    const ranged = ally(melee.state, [4, 2], "RANGED");
    const all = ally(ranged.state, [5, 3], "ALL");
    let state = advanceTo(all.state, 1);
    near(attack(state, melee.ref), 10 * (1 + p.talent.attack));
    near(attack(state, ranged.ref), 10);
    near(attack(state, all.ref), 10);
    near(attack(state, source.ref), p.attributes.attack);
    const range = source.ref.get(state).range.tiles;

    const started = chargeAndActivate(state, source.ref, p.skill.cost);
    assert.ok(started.value);
    state = started.state;
    near(attack(state, melee.ref), 10 * (1 + p.talent.attack * p.skill.talentScale));
    near(attack(state, all.ref), 10 * (1 + p.talent.attack * p.skill.talentScale));
    near(attack(state, ranged.ref), 10);
    assert.deepEqual(source.ref.get(state).range.tiles, range);

    state = relocate(state, melee.ref, [8, 2]);
    state = advanceTo(state, state.tick + 1);
    near(attack(state, melee.ref), 10);
    state = relocate(state, melee.ref, [3, 1]);
    state = advanceTo(state, state.tick + 1);
    near(attack(state, melee.ref), 10 * (1 + p.talent.attack * p.skill.talentScale));
    state = advanceTo(state, started.state.tick + p.skill.durationTicks + 1);
    near(attack(state, melee.ref), 10 * (1 + p.talent.attack));
    near(attack(state, all.ref), 10);
});

test("INS-X periodic SP requires another near melee unit and resets its clock on leaving", () => {
    const p = resolve({ ...configuration, skillIndex: 1, module: { id: "uniequip_002_swire", level: 3 } }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const ranged = ally(source.state, [1, 2], "RANGED");
    const melee = ally(ranged.state, [3, 1], "MELEE");
    const sp = state => source.ref.get(state).skill.sp.value;
    const initial = sp(melee.state);
    const interval = p.moduleRecovery.intervalTicks;
    let state = advanceTo(melee.state, interval + 1);
    assert.equal(sp(state), initial);

    state = relocate(state, melee.ref, [2, 1]);
    const contact = state.tick;
    state = advanceTo(state, contact + interval);
    assert.equal(sp(state), initial);
    state = advanceTo(state, contact + interval + 1);
    assert.equal(sp(state), initial + p.moduleRecovery.sp);

    state = relocate(state, melee.ref, [3, 1]);
    state = advanceTo(state, state.tick + interval);
    assert.equal(sp(state), initial + p.moduleRecovery.sp);
    state = relocate(state, melee.ref, [2, 1]);
    const returned = state.tick;
    state = advanceTo(state, returned + interval);
    assert.equal(sp(state), initial + p.moduleRecovery.sp);
    state = advanceTo(state, returned + interval + 1);
    assert.equal(sp(state), initial + 2 * p.moduleRecovery.sp);
});
