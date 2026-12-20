// Contract: [俗心、雅气](../../../../../../docs/content/enemies/act15side/waregeist-scroll.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { all, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("the three scrolls have separate hit counts selected by their parent", () => {
    for (const [suffix, hits] of [
        ["", 3],
        ["_2", 4],
    ]) {
        const enemy = spawnEnemy(battle(), "enemy_1197_sfshu" + suffix, "WALK");
        const born = advanceTo(
            remove(enemy.state, enemy.ref, { reason: "DEATH", killer: null }),
            22,
        );
        const scrolls = all(born).toArray();
        assert.equal(scrolls.length, 3);
        assert.ok(scrolls.every((child) => child.definition.id === "enemy_1198_msfshu" + suffix));
        const struck = deal(
            born,
            createRequest({
                source: null,
                target: scrolls[0].ref,
                attackHit: null,
                applyWay: "NONE",
                attackType: "BUFF",
                parameters: { type: "PHYSICAL", attack: { power: 500 } },
            }),
        ).state;
        assert.deepEqual(
            scrolls.map((child) => child.ref.get(struck).vitality.health.hp),
            [hits - 1, hits, hits],
        );
    }
});
