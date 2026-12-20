// Contract: [Nucleus Broodling](../../../../../../docs/content/enemies/act34side/nucleus-broodling.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("receiving a shielded hit skips the current wait and activates the mode-specific neural aura", () => {
    const guard = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        elemental: elemental(allyBursts),
    });
    const enemy = spawnEnemy(guard.state, "enemy_1439_dslntf", "WALK", {
        overwrittenData: {
            attributes: { atk: { m_defined: true, m_value: 400 } },
            talentBlackboard: [{ key: "1.ep_damage_ratio", value: 0.05 }],
        },
    });
    const main = enemy.ref.get(enemy.state).route.main;
    const waiting = update(
        enemy.state,
        enemy.ref,
        reassign(main.ref, {
            ...main.plan,
            checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 300, timer: null }],
        }),
    );
    const idle = advanceTo(waiting, 35);
    assert.equal(guard.ref.get(idle).elemental.ep.NEURAL, 1000);
    assert.equal(main.ref.get(idle).current.type, "WAIT");
    const shielded = install(idle, enemy.ref, blockOnce(1000), effectInitial).state;
    const hit = deal(
        shielded,
        createRequest({
            source: guard.ref,
            target: enemy.ref,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power: 100 } },
        }),
    ).state;
    assert.equal(enemy.ref.get(hit).vitality.health.hp, 30000);
    assert.equal(main.ref.get(hit).index, 1);
    const active = advanceTo(hit, hit.tick + 30);
    assert.equal(guard.ref.get(active).elemental.ep.NEURAL, 980);
    assert.ok(enemy.ref.get(active).position[0] > 1.5);
});
