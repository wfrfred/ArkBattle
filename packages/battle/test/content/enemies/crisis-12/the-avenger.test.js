// Contract: [“复仇者”](../../../../../../docs/content/enemies/crisis-12/the-avenger.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBattlefieldMap } from "../../../../dist/content/level/map.js";
import { parseRouteDefinition } from "../../../../dist/content/level/route.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { createAttract, stun } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { appear } from "../../../../dist/core/unit/capability/presence/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { compose, update } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, near, target } from "../../../helpers/scenario.js";

const level = await loadLevel(new URL(
    "../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/rune/level_rune_14-01.json",
    import.meta.url,
));
const spawn = level.waves[0].fragments[5].actions[3];
const { plan } = parseRouteDefinition(level.routes[spawn.routeIndex]);
const map = parseBattlefieldMap(level.mapData, {
    mire: null, deepsea: null, tileDeploymentPrefabs: [],
    consumeTileBlackboard: ({ tileKey }, { key }) =>
        tileKey === "tile_road" && ["damage", "cd_min", "cd_max"].includes(key),
});
const ally = { side: { value: "ALLY" } };

function avenger(position = plan.startPosition, index = 0) {
    const { state, ref } = spawnEnemy(battle([], { map }), "enemy_1539_reid", "WALK", { destination: null });
    const main = ref.get(state).route.main;
    return { state: update(state, ref, compose(appear(position), reassign(main.ref, plan, index))), ref };
}

function speed(state, ref) {
    const self = ref.get(state);
    return resolve(self.definition.locomotion.speed, self.locomotion.speed, state, self) * 30;
}

function adjust(state, target, delta) {
    return applyAdjustment(state, { source: null, killer: null, target, delta }).state;
}

test("AtkUp follows the inclusive half-HP boundary without starting Rush", () => {
    const { state, ref } = avenger();
    const half = advanceTo(adjust(state, ref, -11500), 20);
    assert.equal(resolveAttack(half, ref.get(half)), 2240);
    near(speed(half, ref), 0.65);
    const healed = adjust(half, ref, 1);
    assert.equal(resolveAttack(healed, ref.get(healed)), 800);
});

test("rune_14-01 Rush selects a tile on the current leg, then resumes the original route before speed expires", () => {
    const { state, ref } = avenger([3, 6]);
    const decoy = target(state, [3, 5], ally);
    const outside = target(decoy.state, [5, 6], ally);
    const walking = advanceTo(outside.state, 10);
    assert.equal(ref.get(walking).action.actions.get("Rush").execution, null);
    const rushing = advanceUntil(walking, s => speed(s, ref) > 1, 45);
    const self = ref.get(rushing);
    near(speed(rushing, ref), 1.95);
    assert.equal(resolveAttack(rushing, self), 800);
    assert.deepEqual(self.route.main.current.position, [5, 6]);
    assert.deepEqual(self.route.main.plan.checkpoints.slice(1), plan.checkpoints);
    assert.deepEqual(self.route.main.plan.destination, plan.destination);
    const past = advanceUntil(rushing, s => ref.get(s).position[0] > 6, 70);
    assert.deepEqual(ref.get(past).route.main.current.position, [10, 6]);
    near(speed(past, ref), 1.95);
    const last = advanceTo(past, rushing.tick + 134);
    near(speed(last, ref), 1.95);
    const ended = advanceTo(last, last.tick + 1);
    near(speed(ended, ref), 0.65);
    assert.equal(ref.get(ended).action.actions.get("Rush").cooldown.readyAtTick, last.tick + 150);
});

test("Rush neither selects along an attraction route nor redirects it during windup", () => {
    const { state, ref } = avenger([10, 5], 1);
    const lure = s => install(s, ref, createAttract([10, 6]), effectInitial).state;
    const bait = target(lure(state), [10, 6], ally);
    near(speed(advanceTo(bait.state, 21), ref), 0.65);

    const ahead = target(state, [10, 4], ally);
    const rushing = advanceTo(lure(advanceTo(ahead.state, 5)), 21);
    near(speed(rushing, ref), 1.95);
    assert.ok(ref.get(rushing).position[1] > 5);
    assert.deepEqual(ref.get(rushing).route.main.plan.checkpoints, plan.checkpoints);
});

test("only the reborn Avenger can complete Rush through stun during windup", () => {
    const { state, ref } = avenger([10, 5], 1);
    const guard = target(state, [10, 4], ally);
    function interrupt(initial) {
        const casting = advanceTo(initial, initial.tick + 5);
        const stunned = install(casting, ref, stun, { ...effectInitial, expiration: duration(20) });
        return speed(advanceTo(stunned.state, initial.tick + 20), ref);
    }
    near(interrupt(guard.state), 0.65);
    near(interrupt(advanceTo(adjust(guard.state, ref, -23000), 151)), 1.95);
});

test("lethal damage clears Rush and recharges the same unit to half HP in the last 2.5 seconds", () => {
    const { state, ref } = avenger([10, 5], 1);
    const defender = target(state, [10, 4], {
        ...ally,
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const rushing = advanceUntil(defender.state, s => speed(s, ref) > 1, 25);
    const fallen = adjust(rushing, ref, -23000);
    near(speed(fallen, ref), 0.65);
    const waiting = advanceTo(fallen, fallen.tick + 76);
    assert.equal(ref.get(waiting).vitality.health.hp, 1);
    const charging = advanceTo(waiting, fallen.tick + 106);
    near(ref.get(charging).vitality.health.hp, 4600);
    const returned = advanceTo(charging, fallen.tick + 151);
    assert.equal(ref.get(returned).vitality.health.hp, 11500);
    assert.equal(resolveAttack(returned, ref.get(returned)), 2240);
    const again = advanceUntil(returned, s => speed(s, ref) > 1, 20);
    const route = ref.get(again).route.main;
    assert.equal(route.index, 1);
    assert.deepEqual(route.current.position, [10, 4]);
    assert.deepEqual(route.plan.checkpoints.slice(2), ref.get(fallen).route.main.plan.checkpoints.slice(1));
    const hit = advanceTo(again, again.tick + 50);
    assert.equal(ref.get(hit).blockable.relation.blocker, defender.ref);
    assert.equal(defender.ref.get(hit).vitality.health.hp, 7760);
    assert.equal(ref.get(adjust(hit, ref, -11500)), undefined);
});
