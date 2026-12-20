// Contract: [Soda Bottle](../../../../../../docs/content/enemies/act47side/soda-bottle.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near } from "../../../helpers/scenario.js";

test("Soda Bottle loses HP every tenth second while stun resets only the half-second speed counter", () => {
    const bottle = spawnEnemy(battle(), "enemy_10146_nscola", "FLY", { destination: null });
    function speed(state) {
        const unit = bottle.ref.get(state);
        return resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit) * 30;
    }
    const early = advanceTo(bottle.state, 13);
    near(speed(early), 0.3);
    assert.equal(bottle.ref.get(early).vitality.health.hp, 4952);
    const fast = advanceTo(early, 31);
    near(speed(fast), 0.48);
    const stunned = install(fast, bottle.ref, stun, { ...effectInitial, expiration: duration(20) }).state;
    const reset = advanceTo(stunned, 46);
    near(speed(reset), 0.3);
    assert.equal(bottle.ref.get(reset).vitality.health.hp, 4820);
    near(speed(advanceTo(reset, 61)), 0.39);
});
