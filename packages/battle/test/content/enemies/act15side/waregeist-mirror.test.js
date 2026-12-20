// Contract: [身观](../../../../../../docs/content/enemies/act15side/waregeist-mirror.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { hatred } from "../../../../dist/content/common/targeting.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("the mirror draws fire ahead of a nearer enemy but its bronze companion does not", () => {
    const nearer = spawnEnemy(battle(), "enemy_1195_sfyin", "WALK", { destination: [3, 1] });
    const mirror = spawnEnemy(nearer.state, "enemy_1199_sfjin", "WALK");
    const first = (state) => all(state).toArray().sort(hatred(state))[0].ref;
    assert.equal(first(mirror.state), mirror.ref);
    const born = advanceTo(remove(mirror.state, mirror.ref, { reason: "DEATH", killer: null }), 22);
    assert.equal(first(born), nearer.ref);
    assert.deepEqual(
        all(born)
            .filter((unit) => unit.ref !== nearer.ref)
            .map((unit) => unit.definition.id)
            .toArray(),
        ["enemy_1200_msfjin"],
    );
});
