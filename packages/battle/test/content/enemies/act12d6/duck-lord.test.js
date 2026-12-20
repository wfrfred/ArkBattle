// Contract: [Duck Lord](../../../../../../docs/content/enemies/act12d6/duck-lord.md).
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { near } from "../../../helpers/scenario.js";

test("Duck Lord switches to running once on damage and ignores HP loss", () => {
    const duck = spawnEnemy(battle(), "enemy_2001_duckmi_2", "WALK");
    function speed(state) {
        const self = duck.ref.get(state);
        return resolve(self.definition.locomotion.speed, self.locomotion.speed, state, self);
    }
    function hit(state, nature) {
        return deal(state, createRequest({
            source: null, target: duck.ref, attackHit: null, applyWay: "NONE", nature,
            parameters: { type: "TRUE", attack: { power: 100 } },
        })).state;
    }

    const base = speed(duck.state);
    const loss = hit(duck.state, "LOSS");
    near(speed(loss), base);
    const running = hit(loss, "DAMAGE");
    near(speed(running), base * 4);
    near(speed(hit(running, "DAMAGE")), base * 4);
});
