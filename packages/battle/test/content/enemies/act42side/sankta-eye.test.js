// Contract: [Sankta Eye](../../../../../../docs/content/enemies/act42side/sankta-eye.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { activate, ref } from "../../../../dist/core/unit/capability/skill/index.js";
import { definition } from "../../../helpers/skill.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Sankta Eye steals the last cartridge at impact and damages the empty target next time", () => {
    const enemy = spawnEnemy(battle(), "enemy_10084_hlegle", "FLY", { destination: null });
    const skill = definition();
    const ally = target(enemy.state, [2, 1], {
        side: { value: "ALLY" },
        skill: {
            definition: {
                ...skill,
                activation: {
                    ...skill.activation,
                    initialize: () => ({ state: {}, duration: { type: "AMMO", amount: 1 } }),
                },
            },
        },
    });
    const flight = advanceTo(ally.state, 24);
    const loaded = activate(flight, ref(ally.ref.get(flight).skill), null).state;
    assert.equal(ally.ref.get(loaded).skill.activation.duration.remaining, 1);
    const stolen = advanceTo(loaded, 28);
    assert.equal(ally.ref.get(stolen).skill.activation, null);
    assert.equal(ally.ref.get(stolen).vitality.health.hp, 10000);
    assert.equal(ally.ref.get(advanceTo(stolen, 120)).vitality.health.hp, 9000);
});
