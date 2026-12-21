// Contract: [假想敌：械](../../../../../../docs/content/enemies/act3autochess/simulated-machine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { parseRouteDefinition } from "../../../../dist/content/level/route.js";
import { compileSpawnSchedule } from "../../../../dist/content/level/schedule.js";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { isolate, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { modify } from "../../../../dist/core/unit/capability/skill/index.js";
import { all, relocate, remove } from "../../../../dist/core/unit/index.js";
import { loadLevel } from "../../../../dist/data/load.js";
import { actionCapability } from "../../../helpers/actions.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const normal = "enemy_9029_acfnc";
const enhanced = "enemy_9029_acfnc_2";
const units = (state, id) => all(state).filter(unit => unit.definition.id === id).toArray();
const armor = state => units(state, "enemy_9027_acfnca");
const swarm = state => units(state, "enemy_9028_acfncb");
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const ally = (state, position, extra = {}) => target(state, position, {
    side: { value: "ALLY" }, ...extra,
});

async function arena(id, { seed = 7, solo = false } = {}) {
    const stage = (id === normal ? "h07_08" : "h08_04") + (solo ? "_s" : "");
    const level = await loadLevel(new URL(
        `../../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_${stage}.json`,
        import.meta.url,
    ));
    const actionIndex = solo ? 9 : 18;
    const bossRoute = level.routes[level.waves[0].fragments[0].actions[actionIndex].routeIndex];
    const { schedule, rngState } = compileSpawnSchedule(level, {
        actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex }],
        branches: ["acfnca", "left_acfncb", "right_acfncb"],
    }, createEnemyResolver(enemyDatabase), seed,
    raw => parseRouteDefinition(raw, raw === bossRoute ? "MOVE" : "EXIT"));
    const state = advanceTo(battle([], {
        rows: 6, columns: 17, schedule, rngState, lifePoints: { balance: 5, temporary: 0 },
    }), 1);
    const [boss] = units(state, id);
    assert.ok(boss);
    return { state, host: boss.ref };
}

function hit(state, receiver, source, power = 1000) {
    return deal(state, createRequest({
        source, target: receiver, attackHit: null, applyWay: "RANGED",
        parameters: { type: "TRUE", attack: { power } },
    })).state;
}

function operator(state, column, capacity, base = "GUARD") {
    return ally(state, [column, 2], {
        profession: { base, sub: null, extra: [] },
        blocker: { calculateOffset, capacity, rule: blocker.ground, restrictions: [] },
    });
}

test("an ordinary shot follows its victim, spawning only on applied damage, including lethal hits", async () => {
    const { state, host } = await arena(normal);
    const victim = ally(state, [1, 2], { vitality: vitality(650) });
    const muted = install(victim.state, host, silence, effectInitial).state;
    const shot = advanceTo(muted, 30);
    assert.equal(swarm(shot).length, 0);
    const moved = relocate(shot, victim.ref, [2, 2]);
    const after = advanceTo(moved, 80);
    assert.equal(victim.ref.get(after), undefined);
    assert.deepEqual(swarm(after).map(unit => unit.position), [[2, 2]]);
    const blocked = advanceTo(install(moved, victim.ref, blockOnce(), effectInitial).state, 80);
    assert.equal(hp(blocked, victim.ref), 650);
    assert.equal(swarm(blocked).length, 0);
});

test("half HP triggers one armor cast without interrupting the current attack", async () => {
    const { state, host } = await arena(normal);
    const player = ally(state, [1, 2]);
    const half = hit(advanceTo(player.state, 5), host, null, 60000);
    const during = advanceTo(half, 95);
    assert.equal(hp(during, player.ref), 9350);
    assert.equal(armor(during).length, 0);
    const covered = advanceUntil(during, s => armor(s).length === 2, 100);
    const [left, right] = armor(covered).sort((a, b) => a.position[0] - b.position[0]);
    const loss = s => hp(s, host) - hp(hit(s, host, player.ref), host);
    assert.equal(loss(covered), 500);
    assert.equal(loss(relocate(covered, player.ref, [6.2, 2])), 1000);
    assert.equal(loss(relocate(covered, player.ref, [7, 2])), 1000);
    const exposed = remove(covered, left.ref, { reason: "SCRIPT" });
    assert.equal(loss(exposed), 1000);
    assert.equal(loss(relocate(exposed, player.ref, [15, 2])), 500);
    const gone = remove(exposed, right.ref, { reason: "SCRIPT" });
    assert.equal(armor(advanceTo(gone, 500)).length, 0);
});

test("ordinary flood requires 25 SP and never fills an empty side from the other side", async () => {
    const { state, host } = await arena(normal, { solo: true });
    const waiting = advanceTo(state, 749);
    assert.equal(host.get(waiting).skill.sp.value, 24);

    const low = operator(advanceTo(waiting, 750), 2, 1);
    const high = operator(low.state, 5, 3);
    const wave = advanceTo(high.state, 811);
    assert.deepEqual(swarm(wave).map(unit => unit.position).sort(), [[4, 2], [5, 1], [5, 3], [6, 2]]);
    assert.equal(host.get(wave).skill.sp.value, 2);
});

test("enhanced flood opens at zero SP, targets each side independently and tracks locked operators", async () => {
    const { state } = await arena(enhanced);
    const left = operator(state, 2, 3);
    const second = operator(left.state, 5, 2);
    const right = operator(second.state, 13, 1);
    const center = operator(right.state, 8, 6);
    const token = operator(center.state, 15, 5, "TOKEN");
    const casting = advanceTo(token.state, 20);
    const moved = relocate(casting, left.ref, [3, 2]);
    const before = advanceTo(moved, 61);
    assert.equal(swarm(before).length, 0);
    const wave = advanceTo(before, 62);
    assert.deepEqual(swarm(wave).map(unit => unit.position).sort(), [
        [12, 2], [13, 1], [13, 3], [14, 2], [2, 2], [3, 1], [3, 3], [4, 2],
    ]);
});

test("enhanced shots bounce once to the nearest ground target and summon on both impacts", async () => {
    const { state } = await arena(enhanced, { solo: true });
    const first = ally(state, [2, 2]);
    const other = ally(first.state, [2, 3.5]);
    const next = ally(other.state, [3, 2]);
    const air = ally(next.state, [2, 2.5], { layer: { type: "AIR" } });
    const one = advanceUntil(air.state, s => swarm(s).length === 1, 90);
    assert.equal(hp(one, first.ref), 9250);
    const after = advanceTo(one, one.tick + 20);
    assert.equal(hp(after, next.ref), 9400);
    assert.deepEqual(swarm(after).map(unit => unit.position), [[2, 2], [3, 2]]);
    assert.ok(swarm(after).every(unit => unit.vitality.health.hp === 6000));
});

test("enhanced armor launches, still shields from beyond it, then is replaced for 45 SP", async () => {
    const { state, host } = await arena(enhanced);
    const original = armor(state);
    assert.equal(original.length, 2);
    const before = advanceTo(state, 375);
    assert.deepEqual(armor(before).map(unit => unit.position), original.map(unit => unit.position));
    const launched = advanceTo(before, 410);
    assert.equal(armor(launched).length, 2);
    assert.ok(armor(launched).every(unit => Math.abs(unit.position[0] - 8) > 2));
    const player = ally(launched, [0, 2]);
    assert.equal(hp(player.state, host) - hp(hit(player.state, host, player.ref), host), 500);
    const charged = advanceTo(launched, 1349);
    assert.ok(original.every(unit => unit.ref.get(charged)));
    const replaced = advanceUntil(charged, s => original.every(unit => !unit.ref.get(s)), 90);
    const docked = advanceTo(replaced, replaced.tick + 300);
    assert.deepEqual(armor(docked).map(unit => unit.position), original.map(unit => unit.position));
    const again = advanceTo(docked, docked.tick + 115);
    assert.ok(armor(again).some(unit => Math.abs(unit.position[0] - 8) > 2));
    const gone = remove(again, host, { reason: "SCRIPT" });
    assert.equal(armor(gone).length, 0);
});

test("equally ready flood and armor renewal compete, only renewal consumes SP", async () => {
    async function cast(seed) {
        const { state, host } = await arena(enhanced, { seed });
        const ready = modify(state, host, 45, false).state;
        const after = advanceTo(operator(ready, 3, 1).state, 80);
        const replaced = armor(state).every(unit => !unit.ref.get(after));

        return { count: swarm(after).length, sp: host.get(after).skill.sp.value, replaced };
    }
    assert.deepEqual(await cast(1), { count: 4, sp: 45, replaced: false });
    assert.deepEqual(await cast(2), { count: 0, sp: 2, replaced: true });
});

test("flood counts 45 seconds from cast end through launch, normal shots and armor renewal", async () => {
    const { state } = await arena(enhanced);
    const guard = ally(state, [2, 2], { profession: { base: "GUARD", sub: null, extra: [] } });
    const first = advanceTo(guard.state, 62);
    assert.equal(swarm(first).length, 4);
    const before = advanceTo(first, 1515);
    assert.equal(swarm(before).length, 0);
    assert.equal(swarm(advanceTo(before, 1516)).length, 4);
});

test("returning one plate removes both and releases allies still in the beam", async () => {
    const { state } = await arena(enhanced);
    const landed = advanceTo(state, 660);
    const guard = ally(landed, [9, 3], { action: actionCapability() });
    const beam = advanceTo(guard.state, 663);
    const speed = current => resolveSpeed(guard.ref.get(current));
    assert.equal(speed(beam), 20);
    const outside = advanceTo(relocate(beam, guard.ref, [9, 5]), 666);
    assert.equal(speed(outside), 100);
    const [left] = armor(beam).sort((a, b) => a.position[0] - b.position[0]);
    const pushed = hit(beam, left.ref, guard.ref, 60000);
    const cleared = advanceUntil(pushed, current => armor(current).length === 0, 340);
    assert.equal(speed(cleared), 100);
});

test("a plate interrupted on launch stays docked until the next command", async () => {
    const { state } = await arena(enhanced);
    const [plate] = armor(state);
    const interrupted = install(advanceTo(state, 380), plate.ref, isolate, {
        ...effectInitial, expiration: duration(30),
    }).state;
    const waiting = advanceTo(interrupted, 700);
    const guard = ally(waiting, [9, 3], { action: actionCapability() });
    assert.equal(resolveSpeed(guard.ref.get(advanceTo(guard.state, 703))), 100);
    const retry = advanceTo(guard.state, 1040);
    assert.ok(Math.abs(plate.ref.get(retry).position[0] - 8) > 2);
});
