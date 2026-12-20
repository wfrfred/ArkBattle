// Contract: [Adventure Sailor](../../../../../../docs/content/enemies/act39side/adventure-sailor.md).
import { test } from "node:test";
import { releasedPassenger } from "../../../../dist/content/enemies/act39side/adventure-sailor/hasten.js";
import { install } from "../../../../dist/core/effect/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near } from "../../../helpers/scenario.js";

test("Adventure Sailor consumes the transport mark once on the next check", () => {
    const sailor = spawnEnemy(battle(), "enemy_10043_sailor", "WALK");
    function speed(state) {
        const self = sailor.ref.get(state);
        return resolve(self.definition.locomotion.speed, self.locomotion.speed, state, self);
    }
    const base = speed(sailor.state);
    const released = install(sailor.state, sailor.ref, releasedPassenger, effectInitial).state;
    const waiting = advanceTo(released, 8);
    near(speed(waiting), base);
    const accelerated = advanceTo(waiting, 9);
    near(speed(accelerated), base * 2);
    near(speed(advanceTo(accelerated, 39)), base);
});
