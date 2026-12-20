// Contract: [Rhine Defense Member](../../../../../../docs/content/enemies/act19side/rhine-defense-member.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, createRequest, deal, formula, output } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";

test("Rhine shield spends its only charge on the first successful physical or Arts block", () => {
    const enemy = spawnEnemy(battle(), "enemy_1249_lysdb_2", "WALK", { destination: null });
    const request = type => createRequest({
        target: enemy.ref, source: null, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power: 500 } },
    });
    const direct = deal(enemy.state, request("TRUE"));
    assert.equal(direct.value.type, "APPLIED");
    const physical = output(formula(direct.state, request("PHYSICAL"), null));
    const forbidden = apply(physical, { exclude: [], forbidden: new Set(["BLOCKED"]) });
    assert.equal(forbidden.value.type, "APPLIED");
    const blocked = deal(forbidden.state, request("ARTS"));
    assert.equal(blocked.value.received.reason, "BLOCKED");
    const next = deal(blocked.state, request("PHYSICAL"));
    assert.equal(enemy.ref.get(next.state).vitality.health.hp, 6000 - 500 - 200 - 200);
});
