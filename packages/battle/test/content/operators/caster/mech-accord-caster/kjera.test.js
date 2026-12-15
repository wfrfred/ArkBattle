// Contract: [Kjera](../../../../../../../docs/content/operators/caster/mech-accord-caster/kjera.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/kjera/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mech-accord-caster/kjera/unit.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { setDirection } from "../../../../../dist/core/unit/capability/occupancy/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get } from "../../../../../dist/core/battlefield/map/map.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { coldForEnemy, isFrozen } from "../../../../../dist/core/effects/abnormal/index.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";

const profile = { elite: 2, level: 80, skillIndex: 0, skillLevel: 10, potential: 5, trust: 100, module: { id: "uniequip_002_kjera", level: 3 } };

test("Lowland talent counts nondeployable lowland tiles in the current rotated range", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [3, 1]);
    const attack = s => resolveAttack(s, source.ref.get(s));
    let state = update(source.state, source.ref, setTiles([[1, 0], [2, 0]]));
    const change = (position, patch) => {
        state = updateTile(state, position, { ...get(state.battlefield.map, position).state, ...patch });
    };
    change([4, 1], { placement: "NONE" });
    change([5, 1], { placement: "NONE" });
    change([2, 1], { elevation: "HIGHLAND" });
    change([1, 1], { elevation: "HIGHLAND" });
    near(attack(state), p.attributes.attack * (1 + p.talent.highAttackBonus));

    state = update(state, source.ref, setDirection("LEFT"));
    near(attack(state), p.attributes.attack * (1 + p.talent.attackBonus));
});

test("Kjera S2 independently applies Cold before each damage output", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = placeOperator(battle([], { rngState: 44 }), create(p), [1, 1]);
    const victim = target(source.state, [3, 1]);
    const impacts = [];
    let state = update(victim.state, victim.ref, setHook(targetFormula, {
        id: "observe-cold", priority: 0,
        invoke(battle, _context, value) {
            impacts.push({
                cold: forHost(battle, victim.ref).filter(e => e.definition === coldForEnemy).toArray().length,
                frozen: isFrozen(battle, victim.ref),
            });
            return { state: battle, value };
        },
    }));
    state = chargeAndRequest(state, source.ref, 100);
    advanceUntil(state, () => impacts.length === 3, 110);
    assert.deepEqual(impacts, [
        { cold: 0, frozen: false },
        { cold: 1, frozen: false },
        { cold: 2, frozen: true },
    ]);
});
