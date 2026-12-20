// Contract: [磨砻、明鉴](../../../../../../docs/content/enemies/act15side/waregeist-seal.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("both seals leave two matching companions that keep the wave waiting and follow the route", () => {
    for (const suffix of ["", "_2"]) {
        const seal = spawnEnemy(battle(), "enemy_1195_sfyin" + suffix, "WALK");
        const died = remove(seal.state, seal.ref, { reason: "DEATH", killer: null });
        const born = advanceTo(died, 22);
        const seals = all(born).toArray();
        assert.equal(seals.length, 2);
        const moved = advanceTo(born, 82);
        for (const child of seals) {
            assert.equal(child.definition.id, "enemy_1196_msfyin" + suffix);
            assert.ok(born.schedule.waiting.wave.includes(child.ref));
            assert.ok(child.ref.get(moved).position[0] > child.position[0] + 1);
        }
    }
});
