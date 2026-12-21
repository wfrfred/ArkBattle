// Contract: [Londinium equipment](../../../../../../docs/content/enemies/act37side/londinium-equipment.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { equipmentAccess, grantPickup, heldEquipment } from "../../../../dist/content/enemies/act37side/londinium-equipment/shield.js";
import { damage as selectable, inLayers } from "../../../../dist/core/battle/targeting/index.js";
import { install, reconcile, remove, removeEnableRestriction, setEnableRestriction } from "../../../../dist/core/effect/index.js";
import { isDisarmed, isSilenced, isTrembling, resistance, tremble, trembleImmunity } from "../../../../dist/core/effects/abnormal/index.js";
import { invisible } from "../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../dist/core/hook.js";
import { turn } from "../../../../dist/core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { appear, disappear } from "../../../../dist/core/unit/capability/presence/index.js";
import { resolveDefense } from "../../../../dist/core/unit/capability/vitality/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, chargeAndActivate, near, target } from "../../../helpers/scenario.js";
import { definition } from "../../../helpers/skill.js";
import { spawn } from "../../../helpers/unit.js";
import { damage, parameters } from "../../../helpers/vitality.js";

const blade = "enemy_10028_vtswd";
const vest = "enemy_10029_vtshld";
const wand = "enemy_10030_vtwand";
const operator = {
    side: { value: "ALLY" },
    profession: { base: "GUARD", sub: "LORD", extra: [] },
    vitality: vitality(10000, { defense: attribute(100) }),
};

function drop(state, id) {
    return spawnEnemy(state, id, "FLY", { destination: null });
}

function hit(state, source, victim, power, type = "TRUE") {
    return damage(state, { source, target: victim, attackHit: null, parameters: parameters(power, type) }).state;
}

function equipped(id, protection = "FRONT") {
    const enemy = target(battle(), [1, 1], {
        facing: { restrictions: [] },
    }, { facing: { direction: "RIGHT" } });
    const allowed = install(enemy.state, enemy.ref, equipmentAccess(protection), effectInitial).state;
    return { state: drop(grantPickup(allowed, enemy.ref), id).state, ref: enemy.ref };
}

test("a drop lands only on low ground and can take damage despite being untargetable", () => {
    const ally = target(battle(), [2, 1], operator);
    const item = drop(ally.state, blade);
    const idle = item.state;
    assert.ok(inLayers(["GROUND"])(item.ref.get(idle)));
    assert.equal(selectable(ally.ref.get(idle))(idle)(item.ref.get(idle)), false);
    assert.equal(item.ref.get(hit(idle, ally.ref, item.ref, 100)), undefined);

    const map = battle().battlefield.map;
    const tiles = map.tiles.replace(map.columns + 1, {
        ...map.tiles.get(map.columns + 1).state, elevation: "HIGHLAND",
    });
    const high = drop(battle([], { map: { ...map, tiles } }), blade);
    assert.ok(inLayers(["AIR"])(high.ref.get(high.state)));
});

test("only one operator takes a blade and keeps it off tile, leaving the vest for another", () => {
    const token = target(battle(), [1, 1], {
        ...operator, profession: { base: "TOKEN", sub: null, extra: [] },
    });
    const air = target(token.state, [1, 1], { ...operator, layer: { type: "AIR" } });
    const sword = drop(air.state, blade);
    const first = target(sword.state, [1, 1], operator);
    const second = target(first.state, [1, 1], operator);
    const taken = advanceTo(second.state, 1);
    const armor = drop(taken, vest);
    const moved = update(armor.state, first.ref, setPosition([2, 1]));
    assert.equal(resolveAttack(moved, first.ref.get(moved)), 13);
    assert.equal(resolveDefense(moved, first.ref.get(moved)), 100);
    assert.equal(resolveDefense(moved, second.ref.get(moved)), 130);
});

test("a suppressed pickup leaves the item for the next operator without a dormant copy", () => {
    const first = target(battle(), [1, 1], operator);
    const second = target(first.state, [1, 1], operator);
    const restricted = setEnableRestriction(second.state, first.ref, {
        id: "test/suppress-equipment", group: null,
        value: { allows: (_state, { self }) => self.definition.group === null },
    });
    const item = drop(restricted, blade);
    const restored = reconcile(removeEnableRestriction(item.state, first.ref, "test/suppress-equipment"), first.ref);
    assert.equal(resolveAttack(restored, first.ref.get(restored)), 10);
    assert.equal(resolveAttack(restored, second.ref.get(restored)), 13);
});

test("an enemy needs both authorization and a pickup charge, then retries in contact", () => {
    const enemy = target(battle(), [1, 1]);
    const sword = drop(enemy.state, blade);
    const idle = advanceTo(sword.state, 5);
    assert.ok(sword.ref.get(idle));
    const allowed = advanceTo(install(idle, enemy.ref, equipmentAccess("REAR"), effectInitial).state, 6);
    assert.ok(sword.ref.get(allowed));
    const ready = grantPickup(allowed, enemy.ref);
    assert.ok(sword.ref.get(advanceTo(ready, 8)));
    const taken = advanceTo(ready, 9);
    assert.equal(sword.ref.get(taken), undefined);
    assert.equal(resolveAttack(taken, enemy.ref.get(taken)), 17.5);
});

test("hidden operators and absent candidates leave a drop for a later contact", () => {
    const ally = target(battle(), [1, 1], operator);
    const hidden = install(ally.state, ally.ref, invisible, effectInitial);
    const item = drop(hidden.state, vest);
    assert.ok(item.ref.get(item.state));
    const gone = update(item.state, ally.ref, disappear());
    const visible = advanceTo(remove(gone, hidden.value), 2);
    assert.ok(item.ref.get(visible));
    const back = advanceTo(update(visible, ally.ref, appear([1, 1])), 3);
    assert.equal(resolveDefense(back, ally.ref.get(back)), 130);
});

test("blade depletion passes overflow and allows the same kind to be picked up again", () => {
    const enemy = equipped(blade);
    const spare = drop(enemy.state, blade);
    assert.ok(spare.ref.get(spare.state));
    const broken = hit(spare.state, null, enemy.ref, 2050);
    assert.equal(enemy.ref.get(broken).vitality.health.hp, 9950);
    assert.equal(resolveAttack(broken, enemy.ref.get(broken)), 10);
    const replaced = advanceTo(broken, 4);
    assert.equal(spare.ref.get(replaced), undefined);
    assert.equal(resolveAttack(replaced, enemy.ref.get(replaced)), 17.5);
});

test("the vest uses current facing and columns before tremble, never reducing true damage", () => {
    const enemy = equipped(vest);
    const attacker = target(enemy.state, [3, 1], operator);
    const shaking = install(attacker.state, enemy.ref, tremble, effectInitial).state;
    const front = hit(shaking, attacker.ref, enemy.ref, 100, "PHYSICAL");
    const back = hit(turn(front, enemy.ref, "LEFT"), attacker.ref, enemy.ref, 200, "ARTS");
    const level = update(back, attacker.ref, setPosition([1.2, 2]));
    const same = hit(level, attacker.ref, enemy.ref, 300, "PHYSICAL");
    const moved = update(same, attacker.ref, setPosition([0, 1]));
    const done = hit(moved, attacker.ref, enemy.ref, 4000);
    near(enemy.ref.get(done).vitality.health.hp, 10000 - (24 + 240 + 360 + 4800 - 5000));
});

test("rear protection reduces arts from behind", () => {
    const enemy = equipped(vest, "REAR");
    const attacker = target(enemy.state, [0, 1], operator);
    const protectedHit = hit(attacker.state, attacker.ref, enemy.ref, 1000, "ARTS");
    const done = hit(protectedHit, null, enemy.ref, 5000);
    near(enemy.ref.get(done).vitality.health.hp, 9800);
});

test("enemy wand disarms and silences only the first output, even if fully absorbed", () => {
    const enemy = equipped(wand);
    const first = target(enemy.state, [2, 1], operator);
    const second = target(first.state, [3, 1], operator);
    const resistant = install(second.state, first.ref, resistance(0.5), effectInitial).state;
    const guarded = install(resistant, first.ref, blockOnce(), effectInitial).state;
    const one = hit(guarded, enemy.ref, first.ref, 10);
    assert.equal(first.ref.get(one).vitality.health.hp, 10000);
    const two = hit(one, enemy.ref, second.ref, 10);
    assert.ok(isDisarmed(two, first.ref) && isSilenced(two, first.ref));
    assert.equal(isDisarmed(two, second.ref), false);
    const unequipped = hit(second.state, null, enemy.ref, 2000);
    assert.equal(isDisarmed(hit(unequipped, enemy.ref, first.ref, 100), first.ref), false);
    assert.ok(isDisarmed(advanceTo(two, 89), first.ref));
    const expired = advanceTo(two, 90);
    assert.equal(isSilenced(expired, first.ref), false);
});

test("the holder can select arts until the wand breaks without converting other damage", () => {
    const enemy = equipped(wand);
    const ally = target(enemy.state, [2, 1], operator);
    function attack(state) {
        const type = heldEquipment(state, enemy.ref)?.damageType ?? "PHYSICAL";
        return hit(state, enemy.ref, ally.ref, 200, type);
    }
    const special = hit(ally.state, enemy.ref, ally.ref, 200, "PHYSICAL");
    assert.equal(ally.ref.get(special).vitality.health.hp, 9900);
    const armed = attack(special);
    assert.equal(ally.ref.get(armed).vitality.health.hp, 9700);
    const broken = hit(armed, null, enemy.ref, 2000);
    assert.equal(ally.ref.get(attack(broken)).vitality.health.hp, 9600);
});

function armedWand(state) {
    const caster = target(state, [1, 1], { ...operator, skill: { definition: definition() } });
    const item = drop(caster.state, wand);
    return { state: chargeAndActivate(item.state, caster.ref, 2).state, ref: caster.ref };
}

test("a cast arms a delayed first output and a non-renewing three-tick window", () => {
    const caster = armedWand(battle());
    const first = target(caster.state, [3, 1]);
    const resistant = install(first.state, first.ref, resistance(0.5), effectInitial).state;
    const second = target(resistant, [4, 1]);
    const immune = install(second.state, second.ref, trembleImmunity, effectInitial).state;
    const one = hit(advanceTo(immune, 40), caster.ref, first.ref, 100);
    assert.equal(first.ref.get(one).vitality.health.hp, 9100);
    assert.ok(isTrembling(one, first.ref));
    const recast = chargeAndActivate(advanceTo(one, 41), caster.ref, 2);
    assert.ok(recast.value);
    const repeated = hit(recast.state, caster.ref, first.ref, 100);
    assert.equal(first.ref.get(repeated).vitality.health.hp, 8200);
    const two = hit(advanceTo(repeated, 42), caster.ref, second.ref, 100);
    assert.equal(second.ref.get(two).vitality.health.hp, 9100);
    assert.equal(isTrembling(two, second.ref), false);
    const late = hit(advanceTo(two, 43), caster.ref, second.ref, 100);
    assert.equal(second.ref.get(late).vitality.health.hp, 9000);
    assert.ok(isTrembling(advanceTo(late, 340), first.ref));
    assert.equal(isTrembling(advanceTo(late, 342), first.ref), false);
});

test("an enemy-side device takes the extra arts without receiving tremble", () => {
    const caster = armedWand(battle());
    const device = spawn(caster.state, {
        id: "device", hooks: Hooks.empty(), side: { value: "ENEMY" },
        vitality: vitality(10000, { resistance: attribute(50) }),
    }, [3, 1]);
    const done = hit(device.state, caster.ref, device.ref, 100);
    assert.equal(device.ref.get(done).vitality.health.hp, 9500);
    assert.equal(isTrembling(done, device.ref), false);
});

test("allied damage consumes the pending cast without opening the window", () => {
    const caster = armedWand(battle());
    const ally = target(caster.state, [2, 1], operator);
    const enemy = target(ally.state, [3, 1]);
    const one = hit(enemy.state, caster.ref, ally.ref, 100);
    const two = hit(one, caster.ref, enemy.ref, 100);
    assert.equal(ally.ref.get(two).vitality.health.hp, 9900);
    assert.equal(enemy.ref.get(two).vitality.health.hp, 9900);
});

test("the wand deals arts before tremble, which amplifies the triggering hit against a shield", () => {
    const enemy = equipped(blade);
    const moved = update(enemy.state, enemy.ref, setPosition([3, 1]));
    const caster = armedWand(moved);
    const done = hit(caster.state, caster.ref, enemy.ref, 1100);
    assert.equal(enemy.ref.get(done).vitality.health.hp, 9880);
});
