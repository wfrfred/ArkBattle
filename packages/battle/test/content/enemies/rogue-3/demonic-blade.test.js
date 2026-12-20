// Contract: [“邪魔的利刃”](../../../../../../docs/content/enemies/rogue-3/demonic-blade.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

const id = "enemy_2048_smgrd";

test("overlapping trails cover previously visited ground once and release allies outside it", () => {
    const ally = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        action: { ...actionAttributes(120, 1), engagementAttack: null, definitions: [] },
    });
    const first = spawnEnemy(ally.state, id, "WALK");
    const second = spawnEnemy(first.state, id, "WALK");
    let state = update(second.state, first.ref, setPosition([6, 1]));
    state = update(state, second.ref, setPosition([6, 1]));
    state = advanceTo(state, 3);
    assert.equal(resolveSpeed(ally.ref.get(state)), 70);
    const outside = advanceTo(update(state, ally.ref, setPosition([4, 1])), 4);
    assert.equal(resolveSpeed(ally.ref.get(outside)), 120);
});

test("the distant melee strike checks territory at impact and scales attack before defense", () => {
    const ally = target(battle(), [3, 1], {
        side: { value: "ALLY" }, vitality: vitality(10000, { defense: attribute(100) }),
    });
    const enemy = spawnEnemy(ally.state, id, "WALK");
    const windup = advanceTo(enemy.state, 10);
    const inside = update(windup, ally.ref, setPosition([2, 1]));
    assert.equal(ally.ref.get(advanceTo(windup, 35)).vitality.health.hp, 9300);
    assert.equal(ally.ref.get(advanceTo(inside, 35)).vitality.health.hp, 8100);
});
