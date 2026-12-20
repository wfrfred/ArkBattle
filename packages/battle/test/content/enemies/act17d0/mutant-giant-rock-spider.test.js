// Contract: [Mutant Giant Rock Spider](../../../../../../docs/content/enemies/act17d0/mutant-giant-rock-spider.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("SummonToken requires no opponent and its one tumor survives the separate four-way split", () => {
    const spider = spawnEnemy(battle(), "enemy_1133_harchn_2", "WALK", { destination: null });
    const tumors = (state) =>
        all(state)
            .filter((u) => u.definition.id === "enemy_1138_tumor")
            .toArray();
    const before = advanceTo(spider.state, 167);
    assert.equal(tumors(before).length, 0);
    const released = advanceTo(before, 168);
    assert.equal(tumors(released).length, 1);
    const split = advanceTo(remove(released, spider.ref, { reason: "DEATH", killer: null }), 175);
    assert.equal(tumors(split).length, 5);
});

test("silence prevents periodic summoning but leaves the giant spider's ground shot available", () => {
    const spider = spawnEnemy(battle(), "enemy_1133_harchn", "WALK", { destination: null });
    const muted = install(spider.state, spider.ref, silence, effectInitial).state;
    const idle = advanceTo(muted, 175);
    assert.equal(all(idle).toArray().length, 1);
    const ground = target(idle, [2, 1], { side: { value: "ALLY" } });
    const air = target(ground.state, [2, 1], { side: { value: "ALLY" }, layer: { type: "AIR" } });
    const hit = advanceTo(air.state, 205);
    assert.equal(ground.ref.get(hit).vitality.health.hp, 9400);
    assert.equal(air.ref.get(hit).vitality.health.hp, 10000);
});
