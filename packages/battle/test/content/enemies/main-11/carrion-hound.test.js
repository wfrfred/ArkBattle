// Contract: [Carrion Hound](../../../../../../docs/content/enemies/main-11/carrion-hound.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../dist/core/battle/resource/hp/healing/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

test("only bleeding is nonlethal and an ordinary heal at full HP still ends it", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        vitality: vitality(570),
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const hound = spawnEnemy(guard.state, "enemy_1270_nhstlk", "WALK");
    const bitten = advanceUntil(hound.state, (s) => guard.ref.get(s).vitality.health.hp === 20, 30);
    const left = remove(bitten, hound.ref, { reason: "RETREAT" });
    const bleed = advanceTo(left, left.tick + 30);
    assert.equal(guard.ref.get(bleed).vitality.health.hp, 1);
    const killed = deal(
        bleed,
        createRequest({
            source: null,
            target: guard.ref,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power: 1 } },
        }),
    );
    assert.equal(guard.ref.get(killed.state), undefined);
    const topped = applyAdjustment(left, {
        source: null,
        target: guard.ref,
        killer: null,
        delta: 550,
    }).state;
    assert.equal(guard.ref.get(advanceTo(topped, topped.tick + 30)).vitality.health.hp, 470);
    const full = heal(topped, {
        source: null,
        target: guard.ref,
        parameters: { power: 550, multiplier: 1 },
    }).state;
    assert.equal(guard.ref.get(advanceTo(full, full.tick + 30)).vitality.health.hp, 570);
});
