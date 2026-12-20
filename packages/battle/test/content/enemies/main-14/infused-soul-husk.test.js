// Contract: [注能魂灵法骸](../../../../../../docs/content/enemies/main-14/infused-soul-husk.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as projectiles from "../../../../dist/core/projectile/index.js";
import { soulCount } from "../../../../dist/content/enemies/mechanics/soul.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("three orbiting fireballs lock summoning until a collision frees a slot", () => {
    const idle = { destination: null };
    const caster = spawnEnemy(battle(), "enemy_1431_lrmzrd", "WALK", idle);
    const feed = (s) => spawnEnemy(s, "enemy_1428_lrsoul", "WALK", idle).state;
    const first = advanceTo(feed(feed(feed(caster.state))), 15);
    assert.equal(soulCount(first, caster.ref), 2);
    const full = advanceTo(feed(first), 1500);
    const orbs = (s) => projectiles.all(s).filter((p) => p.definition.id === "projectile_enemy_lrmzrd").toArray();
    assert.equal(orbs(full).length, 3);
    assert.equal(soulCount(full, caster.ref), 1);
    const victim = target(full, orbs(full)[0].position, { side: { value: "ALLY" } });
    const hit = advanceTo(victim.state, 1501);
    assert.equal(victim.ref.get(hit).vitality.health.hp, 9100);
    assert.equal(orbs(hit).length, 2);
    const replaced = advanceTo(hit, 1516);
    assert.equal(soulCount(replaced, caster.ref), 0);
    assert.equal(orbs(replaced).length, 3);
});
