// Contract: [子代](../../../../../docs/content/devices/tentacle.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePredefined } from "../../../dist/content/level/predefined.js";
import { targetable } from "../../../dist/content/common/capabilities.js";
import { melee } from "../../../dist/content/common/targeting.js";
import { calculateOffset } from "../../../dist/core/battle/blocking/index.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { at } from "../../../dist/core/battlefield/occupancy.js";
import { duration, install } from "../../../dist/core/effect/index.js";
import { isStunned, stun } from "../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../dist/core/effects/elemental/index.js";
import { invisibleImmunity } from "../../../dist/core/effects/visibility.js";
import { remove } from "../../../dist/core/unit/index.js";
import { loadLevel } from "../../../dist/data/load.js";
import { attribute, elemental, vitality } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { advanceTo, target } from "../../helpers/scenario.js";
import { tables } from "../../helpers/tables.js";

const level = await loadLevel(new URL(
    "../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_04.json",
    import.meta.url,
));
const instance = level.predefines.tokenInsts.find(item => item.hidden && item.inst.characterKey === "trap_039_dstnta");
const { unit } = parsePredefined(instance, tables);
const [x, y] = unit.position;
const ally = { side: { value: "ALLY" } };

function setup() {
    const state = battle([unit], { rows: 7, columns: 12 });
    return { state, ref: at(state.battlefield, unit.position).occupant };
}

test("reveal permits attacks without advancing growth, and expiry frees the occupied tile", () => {
    const child = setup();
    const guard = target(child.state, [x - 1, y], {
        ...ally, blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const selected = state => melee(state, guard.ref.get(state), [
        { type: "CIRCLE", offset: [0, 0], radius: 1 },
    ], 1);
    assert.deepEqual(selected(guard.state), []);
    const revealed = install(guard.state, child.ref, invisibleImmunity, {
        ...effectInitial, expiration: duration(90),
    }).state;
    assert.deepEqual(selected(revealed), [child.ref]);
    const larva = advanceTo(revealed, 360);
    assert.deepEqual(selected(larva), []);
    assert.equal(guard.ref.get(larva).vitality.health.hp, 10000);
    const adult = advanceTo(larva, 361);
    assert.deepEqual(selected(adult), [child.ref]);
    const last = advanceTo(adult, 1050);
    assert.ok(child.ref.get(last));
    assert.equal(at(advanceTo(last, 1051).battlefield, unit.position)?.occupant ?? null, null);
});

test("feeding ignores diagonal and taunt, samples ATK before defense and relocks after target loss", () => {
    const child = setup();
    const diagonal = target(child.state, [x + 1, y + 1], ally);
    const first = target(diagonal.state, [x - 1, y], {
        ...ally, vitality: vitality(1000, { defense: attribute(50) }), elemental: elemental(allyBursts),
    });
    const later = target(first.state, [x, y - 1], { ...ally, targetable: targetable("DEFAULT", "CREATION_ORDER", 2) });
    const fed = advanceTo(later.state, 421);
    assert.equal(first.ref.get(fed).vitality.health.hp, 800);
    assert.equal(first.ref.get(fed).elemental.ep.NEURAL, 700);
    assert.ok(isStunned(fed, first.ref));
    assert.equal(later.ref.get(fed).vitality.health.hp, 10000);
    const lost = remove(fed, first.ref, { reason: "RETREAT" });
    const interrupted = install(advanceTo(lost, 440), child.ref, stun, {
        ...effectInitial, expiration: duration(30),
    }).state;
    assert.equal(later.ref.get(advanceTo(interrupted, 480)).vitality.health.hp, 10000);
    assert.equal(later.ref.get(advanceTo(interrupted, 505)).vitality.health.hp, 9850);
});
