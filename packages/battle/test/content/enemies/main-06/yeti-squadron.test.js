// Contract: [Yeti Squadron](../../../../../../docs/content/enemies/main-06/yeti-squadron.md) and [Sarkaz Swordsman](../../../../../../docs/content/enemies/act9d0/sarkaz-swordsman.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequest, formula } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { frozenForAlly, frozenImmunity, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { target } from "../../../helpers/scenario.js";

test("Yeti Squadron scales attack before defense against effective freeze, while Sarkaz Swordsman lacks a bonus", () => {
    const ally = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        vitality: vitality(1000, { defense: attribute(100) }),
    });
    const frozen = install(ally.state, ally.ref, frozenForAlly, effectInitial).state;

    function amount(state, id) {
        const enemy = spawnEnemy(state, id, "WALK");
        const silenced = install(enemy.state, enemy.ref, silence, effectInitial).state;
        const request = createRequest({
            source: enemy.ref, target: ally.ref, attackHit: null, applyWay: "NONE", attackType: "BUFF",
            parameters: { type: "PHYSICAL", attack: { power: 200, multiplier: 2 } },
        });
        return formula(silenced, request, enemy.ref).value.amount;
    }

    assert.equal(amount(frozen, "enemy_1064_snsbr"), 500);
    const suppressed = install(frozen, ally.ref, frozenImmunity, effectInitial).state;
    assert.equal(amount(suppressed, "enemy_1064_snsbr"), 300);
    assert.equal(amount(frozen, "enemy_1071_dftman"), 300);
});
