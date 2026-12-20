// Contract: [Sarkaz Bloodline Hatred](../../../../../../docs/content/enemies/main-10/sarkaz-bloodline-hatred.md).
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { near } from "../../../helpers/scenario.js";
import assert from "node:assert/strict";
import { test } from "node:test";

test("hatred counts incoming marked creations globally and preserves excess stacks past six", () => {
    const lord = spawnEnemy(battle(), "enemy_1226_dklord", "WALK");
    const attack = (state) => resolveAttack(state, lord.ref.get(state));
    let state = lord.state;
    const gifts = [];
    for (let i = 0; i < 7; i++) {
        const parent = spawnEnemy(state, "enemy_1362_dfat", "WALK");
        near(attack(parent.state), 1000 * (1 + 0.15 * i));
        state = remove(parent.state, parent.ref, { reason: "DEATH", killer: null });
        gifts.push(state.schedule.waiting.wave.at(-1));
    }
    near(attack(state), 1900);
    state = remove(state, gifts[0], { reason: "EXIT" });
    near(attack(state), 1900);
    state = remove(state, gifts[1], { reason: "EXIT" });
    near(attack(state), 1750);
});
