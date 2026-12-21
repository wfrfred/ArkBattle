// Contract: [假想敌：铳](../../../../../../docs/content/enemies/act1autochess/simulated-hunter.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal, targetApplied } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { setAdmissionRestriction } from "../../../../dist/core/effect/index.js";
import { isBlockFree } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { isInvincible } from "../../../../dist/core/effects/protection/index.js";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { relocate, remove, setHook, update } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { attribute, elemental, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

async function hunter(state, stage) {
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const id = stage.startsWith("h07") ? "enemy_9017_achunt" : "enemy_9017_achunt_2";
    const entry = level.enemyDbRefs.find(row => row.id === id);
    assert.ok(entry);

    return spawnEnemy(state, id, "WALK", { ...entry, destination: null });
}

const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const speed = (state, unit) => resolveSpeed(unit.ref.get(state));
const ally = (state, position, defense = 0, extra = {}) => target(state, position, {
    side: { value: "ALLY" },
    vitality: vitality(10000, { defense: attribute(defense) }),
    elemental: elemental(allyBursts),
    ...extra,
});
const guard = { blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] } };
const rays = state => projectiles.all(state).filter(p => p.definition.id === "projectile_enemy_achunt_ray").toArray();

function spring(state, id, position) {
    const unit = spawnEnemy(state, id, "WALK", { destination: null });
    return { ref: unit.ref, state: relocate(unit.state, unit.ref, position) };
}

function received(state, unit, type) {
    const hit = deal(state, createRequest({
        source: null, target: unit.ref, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power: 2000 } },
    }));

    return hp(state, unit) - hp(hit.state, unit);
}

test("short-range shots build speed at release and switching to the blocker starts a separate attack", async () => {
    const gun = await hunter(battle(), "h07_02");
    const far = ally(gun.state, [2.5, 1], 500);
    const low = ally(far.state, [1, 1]);
    const high = ally(low.state, [1.7, 1], 150, { layer: { type: "AIR" } });
    const windup = advanceTo(high.state, 33);
    assert.equal(speed(windup, gun), 20);
    const lost = remove(windup, high.ref, { reason: "RETREAT" });
    assert.equal(speed(advanceTo(lost, 40), gun), 20);
    const fired = advanceTo(windup, 34);
    assert.equal(speed(fired, gun), 100);
    near(hp(fired, high), 10000);
    const second = advanceTo(fired, 210);
    near(hp(second, high), 10000 - 600 * 2);
    near(hp(second, low), 10000);
    near(hp(second, far), 10000);
    assert.equal(speed(second, gun), 180);
    assert.equal(speed(advanceTo(second, 470), gun), 420);
    const tank = ally(second, [1, 1], 0, guard);
    const blocked = advanceTo(tank.state, 280);
    near(hp(blocked, tank), 9250);
    assert.equal(speed(blocked, gun), 100);
    near(tank.ref.get(blocked).elemental.ep.EROSION, 700);
});

test("charge locks the strongest lowland defender, hits air on contact once and restores blocking on arrival", async () => {
    const gun = await hunter(battle(), "h07_02_s");
    const tank = ally(advanceTo(gun.state, 299), [6, 1], 100);
    const other = ally(tank.state, [4, 1]);
    const air = ally(other.state, [3.5, 1], 200, { layer: { type: "AIR" } });
    const rushing = advanceTo(air.state, 310);
    assert.equal(isBlockFree(rushing, gun.ref), true);
    const arrived = advanceUntil(rushing, state => !isBlockFree(state, gun.ref), 100);
    assert.ok(gun.ref.get(arrived).position[0] > 5);
    near(hp(arrived, air), 9300);
    near(hp(arrived, other), 9100);
    near(air.ref.get(arrived).elemental.ep.EROSION, 700);
    assert.equal(speed(arrived, gun), 20);
});

test("enhanced charge releases a blocker and keeps the mode until timeout after losing its target", async () => {
    const gun = await hunter(battle(), "h08_02_s");
    const victim = ally(advanceTo(gun.state, 300), [6, 1], 100);
    const tank = ally(victim.state, [1, 1], 0, guard);
    const rushing = advanceTo(tank.state, 305);
    near(hp(rushing, tank), 10000 - 750 * 1.5);
    assert.equal(gun.ref.get(rushing).blockable.relation, null);
    const lost = remove(rushing, victim.ref, { reason: "RETREAT" });
    const waiting = advanceTo(lost, 740);
    assert.equal(isBlockFree(waiting, gun.ref), true);
    near(hp(waiting, tank), hp(rushing, tank));
    assert.equal(isBlockFree(advanceTo(waiting, 760), gun.ref), false);
});

test("a rejected ray aura leaves no projectile behind", async () => {
    const endpoint = spring(battle(), "enemy_9018_actrpa", [7, 2]);
    const gun = await hunter(advanceTo(endpoint.state, 3), "h08_02");
    const denied = setAdmissionRestriction(gun.state, gun.ref, {
        id: "reject-link", group: null, value: { allows: (_, { definition }) => definition.id !== "simulated-hunter/line" },
    });
    assert.equal(rays(advanceTo(denied, 10)).length, 0);
});

test("overlapping diagonal links damage only characters once per second and follow moving endpoints", async () => {
    const first = spring(battle(), "enemy_9018_actrpa", [7, 2]);
    const second = spring(first.state, "enemy_9019_actrpb", [7, 2]);
    const gun = await hunter(advanceTo(second.state, 3), "h08_02");
    const unit = ally(gun.state, [4, 1.5], 0, { profession: { base: "GUARD", sub: "LORD", extra: [] } });
    const device = ally(unit.state, [4, 1.5]);
    const before = advanceTo(device.state, 32);
    assert.equal(rays(before).length, 2);
    near(hp(before, unit), 10000);
    const interrupted = update(before, unit.ref, setHook(targetApplied, {
        id: "break-link", priority: 0,
        invoke: state => ({ state: remove(state, first.ref, { reason: "SCRIPT" }), value: undefined }),
    }));
    near(hp(advanceTo(interrupted, 36), unit), 9900);
    const hit = advanceTo(remove(before, first.ref, { reason: "SCRIPT" }), 36);
    near(hp(hit, unit), 9900);
    near(hp(hit, device), 10000);
    near(unit.ref.get(hit).elemental.ep.EROSION, 700);
    const moved = relocate(hit, second.ref, [7, 0]);
    const clear = advanceTo(moved, 75);
    near(hp(clear, unit), 9900);
    assert.equal(rays(clear).length, 1);
    const end = remove(clear, gun.ref, { reason: "RETREAT" });
    assert.equal(rays(end).length, 0);
    assert.ok(second.ref.get(end));
});

test("the two hunters mark one another and the three earlier springs, then death kills only the family", async () => {
    const a = spring(battle(), "enemy_9018_actrpa", [7, 2]);
    const b = spring(a.state, "enemy_9019_actrpb", [7, 1]);
    const c = spring(b.state, "enemy_9020_actrpc", [7, 0]);
    const left = await hunter(advanceTo(c.state, 3), "h08_02");
    const right = await hunter(left.state, "h08_02");
    const bystander = target(relocate(right.state, right.ref, [2, 1]), [5, 1]);
    const linked = advanceTo(bystander.state, 10);
    assert.equal(rays(linked).length, 6);
    near(received(linked, left, "PHYSICAL"), 180);
    near(received(linked, right, "ARTS"), 160);
    near(received(linked, left, "TRUE"), 2000);
    const paired = [a, b, c].reduce((state, unit) => remove(state, unit.ref, { reason: "SCRIPT" }), linked);
    near(received(paired, left, "PHYSICAL"), 180);
    near(received(remove(paired, right.ref, { reason: "SCRIPT" }), left, "PHYSICAL"), 900);
    const chase = advanceTo(linked, 620);
    for (const spring of [a, b, c]) {
        assert.equal(isInvincible(chase, spring.ref), true);
        assert.ok(spring.ref.get(chase).position[0] < 7);
    }
    const end = remove(chase, left.ref, { reason: "DEATH", killer: null });
    for (const unit of [right, a, b, c]) assert.equal(unit.ref.get(end), undefined);
    assert.ok(bystander.ref.get(end));
    assert.equal(rays(end).length, 0);
});
