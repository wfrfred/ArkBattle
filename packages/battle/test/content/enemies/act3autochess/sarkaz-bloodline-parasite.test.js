// Contract: [Sarkaz Bloodline Parasite](../../../../../../docs/content/enemies/act3autochess/sarkaz-bloodline-parasite.md).
import { updateTile } from "../../../../dist/core/battle/battlefield.js";
import { get } from "../../../../dist/core/battlefield/map/map.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { remove, update, setPosition } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("overlapping parasite contacts leave a single final-only gift along the victim route and cannot recurse", () => {
    const victim = spawnEnemy(battle(), "enemy_1222_dpvt", "WALK");
    const first = spawnEnemy(victim.state, "enemy_9030_acpara", "WALK", { destination: null });
    const second = spawnEnemy(first.state, "enemy_9030_acpara", "WALK", { destination: null });
    const state = advanceTo(second.state, 24);
    const killed = remove(state, victim.ref, { reason: "DEATH", killer: null });
    assert.equal(killed.schedule.waiting.wave.length, 0);
    assert.equal(killed.schedule.waiting.final.length, 1);
    const [gift] = killed.schedule.waiting.final;
    assert.equal(gift.get(killed).definition.id, "enemy_1221_dzomg");
    assert.deepEqual(gift.get(killed).position, victim.ref.get(state).position);
    const traveled = advanceTo(killed, 30);
    assert.ok(gift.get(traveled).position[0] > gift.get(killed).position[0]);
    const finished = remove(traveled, gift, { reason: "DEATH", killer: null });
    assert.equal(finished.schedule.waiting.final.length, 0);
});

test("a parasitized flyer dying over a fly-only tile leaves its gift on the nearest walkable neighbor", () => {
    const initial = battle();
    const obstacle = updateTile(initial, [2, 1], {
        ...get(initial.battlefield.map, [2, 1]).state,
        passability: "FLY_ONLY",
    });
    const victim = spawnEnemy(obstacle, "enemy_1005_yokai", "FLY");
    const parasite = spawnEnemy(victim.state, "enemy_9030_acpara", "WALK", { destination: null });
    const state = advanceTo(update(parasite.state, victim.ref, setPosition([2.2, 1])), 2);
    const killed = remove(state, victim.ref, { reason: "DEATH", killer: null });
    assert.equal(killed.schedule.waiting.final.length, 1);
    const [gift] = killed.schedule.waiting.final;
    assert.deepEqual(gift.get(killed).position, [3, 1]);
    assert.ok(gift.get(advanceTo(killed, 8)).position[0] > 3);
});

test("leaving one aura preserves the other contact until that parasite is silenced", () => {
    const victim = spawnEnemy(battle(), "enemy_1222_dpvt", "WALK", { destination: null });
    const first = spawnEnemy(victim.state, "enemy_9030_acpara", "WALK", { destination: null });
    const second = spawnEnemy(first.state, "enemy_9030_acpara", "WALK", { destination: null });
    const left = advanceTo(update(second.state, first.ref, setPosition([6, 1])), 2);
    const kill = (state) => remove(state, victim.ref, { reason: "DEATH", killer: null });
    assert.equal(kill(left).schedule.waiting.final.length, 1);
    const silenced = install(left, second.ref, silence, effectInitial).state;
    assert.equal(kill(silenced).schedule.waiting.final.length, 0);
});

test("the parasite's fixed contact exclusion rejects a Touch before the death filter", () => {
    const victim = spawnEnemy(battle(), "enemy_1222_dpvt", "WALK", { destination: null });
    const state = advanceTo(
        remove(victim.state, victim.ref, { reason: "DEATH", killer: null }),
        31,
    );
    const [touch] = state.schedule.waiting.wave;
    const parasite = spawnEnemy(state, "enemy_9030_acpara", "WALK", { destination: null });
    const ended = remove(advanceTo(parasite.state, 33), touch, { reason: "DEATH", killer: null });
    assert.equal(ended.schedule.waiting.final.length, 0);
});
