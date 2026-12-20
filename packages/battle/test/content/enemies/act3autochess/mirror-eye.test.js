// Contract: [Mirror Eye](../../../../../../docs/content/enemies/act3autochess/mirror-eye.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { createRequest, deal, sourceFormula } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { clear, forHost, install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { setHook, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function mirrorEye(state) {
    return spawnEnemy(state, "enemy_9039_acrefm", "WALK");
}

function attacker() {
    return target(battle(), [4, 1], {
        side: { value: "ALLY" },
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
    });
}

function hit(state, target, source, type, killer = source) {
    return deal(state, createRequest({
        target, source, killer, attackHit: null, applyWay: "NONE", attackType: "BUFF",
        parameters: { type, attack: { power: 1000 } },
    })).state;
}

test("Mirror Eye needs active refraction and an actual Arts damage source, even with kill credit", () => {
    const ally = attacker();
    const eye = mirrorEye(ally.state);
    const speed = state => resolveSpeed(ally.ref.get(state));
    assert.equal(speed(hit(eye.state, eye.ref, ally.ref, "PHYSICAL")), 100);
    assert.equal(speed(hit(eye.state, eye.ref, null, "ARTS", ally.ref)), 100);
    const converted = update(eye.state, ally.ref, setHook(sourceFormula, {
        id: "test/convert-to-arts", priority: 0,
        invoke: (state, _context, value) => ({ state, value: { ...value, type: "ARTS" } }),
    }));
    assert.equal(speed(hit(converted, eye.ref, ally.ref, "PHYSICAL")), 50);
    const blocked = install(eye.state, eye.ref, blockOnce(), effectInitial).state;
    assert.equal(speed(hit(blocked, eye.ref, ally.ref, "ARTS")), 100);
    const silenced = install(eye.state, eye.ref, silence, effectInitial).state;
    assert.equal(speed(hit(silenced, eye.ref, ally.ref, "ARTS")), 100);
    assert.equal(speed(hit(clear(eye.state, eye.ref), eye.ref, ally.ref, "ARTS")), 100);
});

test("Arts ticks on different Mirror Eyes refresh one debuff and retain its first source", () => {
    const ally = attacker();
    const first = mirrorEye(ally.state);
    const second = mirrorEye(first.state);
    const struck = hit(second.state, first.ref, ally.ref, "ARTS", null);
    assert.equal(resolveSpeed(ally.ref.get(struck)), 50);
    const refreshed = hit(advanceTo(struck, 30), second.ref, ally.ref, "ARTS");
    assert.equal(resolveSpeed(ally.ref.get(refreshed)), 50);
    const silenced = install(refreshed, first.ref, silence, effectInitial).state;
    const last = advanceTo(silenced, 119);
    assert.equal(resolveSpeed(ally.ref.get(last)), 50);
    const [debuff] = forHost(last, ally.ref);
    assert.equal(debuff.source, first.ref);
    assert.equal(resolveSpeed(ally.ref.get(advanceTo(last, 120))), 100);
});
