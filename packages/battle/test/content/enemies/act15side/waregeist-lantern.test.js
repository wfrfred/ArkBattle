// Contract: [清明、堂皇](../../../../../../docs/content/enemies/act15side/waregeist-lantern.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { allowsRestrictions } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const ally = { side: { value: "ALLY" } };

test("the lantern casts through silence, hides nearby allies but never itself and recasts after cooldown", () => {
    const lantern = spawnEnemy(battle(), "enemy_1209_sfden", "WALK", { destination: null });
    const observer = target(lantern.state, [4, 1], ally);
    const air = target(observer.state, [1, 2], { layer: { type: "AIR" } });
    const silenced = install(air.state, lantern.ref, silence, effectInitial).state;
    const visible = (state, unit) =>
        allowsRestrictions(state, observer.ref.get(state))(unit.get(state));
    const windup = advanceTo(silenced, 171);
    assert.equal(visible(windup, air.ref), true);
    const cast = advanceTo(windup, 172);
    assert.equal(visible(cast, air.ref), false);
    assert.equal(visible(cast, lantern.ref), true);
    const passer = spawnEnemy(cast, "enemy_1195_sfyin", "WALK");
    assert.equal(visible(advanceTo(passer.state, 175), passer.ref), false);
    const left = advanceTo(passer.state, 230);
    assert.equal(visible(left, passer.ref), true);
    assert.equal(visible(left, air.ref), false);
    const expired = advanceTo(left, 262);
    assert.equal(visible(expired, air.ref), true);
    const ready = advanceTo(expired, 663);
    assert.equal(visible(ready, air.ref), true);
    assert.equal(visible(advanceTo(ready, 664), air.ref), false);
});

test("blocking reveals the recipient, releasing restores invisibility and killing the lantern ends it", () => {
    const lantern = spawnEnemy(battle(), "enemy_1209_sfden_2", "WALK", { destination: null });
    const observer = target(lantern.state, [4, 1], ally);
    const recipient = spawnEnemy(observer.state, "enemy_1195_sfyin", "WALK", { destination: null });
    const visible = (state) =>
        allowsRestrictions(state, observer.ref.get(state))(recipient.ref.get(state));
    const cast = advanceTo(recipient.state, 175);
    assert.equal(visible(cast), false);
    const guard = target(cast, [1, 1], {
        ...ally,
        vitality: vitality(10000, { resistance: attribute(50) }),
        blocker: { calculateOffset, capacity: 2, rule: blocker.ground, restrictions: [] },
    });
    const blocked = advanceTo(guard.state, 212);
    assert.equal(visible(blocked), true);
    assert.equal(guard.ref.get(blocked).vitality.health.hp, 10000 - 310 - 350);
    const freed = remove(blocked, guard.ref, { reason: "RETREAT" });
    assert.equal(visible(freed), false);
    const died = remove(freed, lantern.ref, { reason: "DEATH", killer: null });
    assert.equal(visible(died), true);
    const born = advanceTo(died, 235);
    assert.deepEqual(
        all(born)
            .filter((unit) => unit.ref !== observer.ref && unit.ref !== recipient.ref)
            .map((unit) => unit.definition.id)
            .toArray(),
        ["enemy_1210_msfden_2"],
    );
});

test("the base lantern leaves copper instead of iron, and only on death", () => {
    const lantern = spawnEnemy(battle(), "enemy_1209_sfden", "WALK");
    const survivors = (end) =>
        all(advanceTo(remove(lantern.state, lantern.ref, end), 22))
            .map((unit) => unit.definition.id)
            .toArray();
    assert.deepEqual(survivors({ reason: "EXIT" }), []);
    assert.deepEqual(survivors({ reason: "DEATH", killer: null }), ["enemy_1210_msfden"]);
});
