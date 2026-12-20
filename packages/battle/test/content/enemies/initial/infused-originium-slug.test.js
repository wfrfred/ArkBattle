// Contract: [Infused Originium Slug](../../../../../../docs/content/enemies/initial/infused-originium-slug.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { step } from "../../../../dist/core/battle/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("Infused Originium Slug checks silence at death and selects blast victims one second later", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1021_bslime", level: 0, overwrittenData: null,
    });
    const plan = { startPosition: [1, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const slug = spawn(battle(), definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const ally = { side: { value: "ALLY" } };
    const leaving = target(slug.state, [2, 1], ally);
    const death = { reason: "DEATH", killer: null };
    const silenced = install(leaving.state, slug.ref, silence, effectInitial).state;
    assert.equal(remove(silenced, slug.ref, death).battlefield.projectiles.size, 0);

    const before = advanceTo(remove(leaving.state, slug.ref, death), 30);
    assert.equal(leaving.ref.get(before).vitality.health.hp, 10000);
    const moved = update(before, leaving.ref, setPosition([4, 1]));
    const arriving = target(moved, [2, 1], ally);
    const hit = step(arriving.state, []);
    assert.equal(leaving.ref.get(hit).vitality.health.hp, 10000);
    assert.equal(arriving.ref.get(hit).vitality.health.hp, 10000 - 1040);
});
