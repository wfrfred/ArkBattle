// Contract: [圣堂剑士](../../../../../../docs/content/enemies/act42side/sanctuary-swordsman.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isDisarmed } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { cancelForUnit } from "../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo } from "../../../helpers/scenario.js";

test("ForeverEnhance pays on startup but commits permanent bonuses only at the Skill event", () => {
    const knight = spawnEnemy(battle(), "enemy_10087_hlchgr", "WALK", { destination: null });
    const stats = state => {
        const unit = knight.ref.get(state);
        const speed = resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
        return [unit.skill.sp.value, resolveAttack(state, unit), Math.round(speed * 3000)];
    };
    const windup = advanceTo(knight.state, 190);
    assert.equal(isDisarmed(windup, knight.ref), true);
    assert.deepEqual(stats(windup), [4, 400, 120]);
    const stopped = cancelForUnit(windup, knight.ref, "INTERRUPT");
    assert.equal(isDisarmed(stopped, knight.ref), false);
    assert.deepEqual(stats(advanceTo(stopped, 220)), [4, 400, 120]);

    const released = advanceTo(windup, 191);
    assert.deepEqual(stats(released), [4, 480, 144]);
    assert.equal(isDisarmed(released, knight.ref), true);
    const next = advanceTo(cancelForUnit(released, knight.ref, "INTERRUPT"), 400);
    assert.deepEqual(stats(next), [3, 560, 168]);
    assert.equal(isDisarmed(next, knight.ref), false);
    assert.deepEqual(stats(advanceTo(next, 1130)), [0, 800, 240]);
});
