// Contract: [Dublinn Phalanx](../../../../../../docs/content/enemies/main-09/dublinn-phalanx.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveDefense, resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";

test("phalanx defense stacks across ranks and remains separate from refraction", () => {
    const soldier = spawnEnemy(battle(), "enemy_1169_duphlx", "WALK");
    const defense = state => resolveDefense(state, soldier.ref.get(state));
    assert.equal(defense(soldier.state), 300);
    const other = spawnEnemy(soldier.state, "enemy_1169_duphlx", "WALK");
    const commander = spawnEnemy(other.state, "enemy_1169_duphlx_2", "WALK");
    const muted = install(commander.state, soldier.ref, silence, effectInitial).state;
    assert.equal(resolveResistance(muted, soldier.ref.get(muted)), 0);
    assert.equal(defense(muted), 700);
    assert.equal(defense(remove(muted, other.ref, { reason: "EXIT" })), 500);
});
