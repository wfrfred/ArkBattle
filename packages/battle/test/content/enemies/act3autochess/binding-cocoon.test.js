// Contract: [淤困之茧](../../../../../../docs/content/enemies/act3autochess/binding-cocoon.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isEnhanced, spawn } from "../../../../dist/content/enemies/act3autochess/binding-cocoon/unit.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isBlockFree, isForceDisarmed, isTeleportImmune } from "../../../../dist/core/effects/abnormal/index.js";
import { untargetable } from "../../../../dist/core/effects/visibility.js";
import { canActivate } from "../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../dist/core/unit/capability/targetable/capability.js";
import { all, ref, relocate, remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";
import * as skill from "../../../helpers/skill.js";

const operator = { side: { value: "ALLY" }, profession: { base: "GUARD", sub: "LORD", extra: [] } };

function departure(state, host) {
    return state.events.find(event => event.type === "UNIT_REMOVED" && ref(event.unit) === host)?.reason;
}

function cocoon(state) {
    return spawnEnemy(state, "enemy_9036_acweb", "WALK");
}

test("Binding Cocoon binds operators on its tile, releases on exit and binds again on return", () => {
    const ally = target(battle(), [1, 1], { ...operator, skill: { definition: skill.definition() } });
    const token = target(ally.state, [1, 1], {
        ...operator, profession: { base: "TOKEN", sub: null, extra: [] },
    });
    const hidden = target(token.state, [1, 1], operator);
    const web = cocoon(install(hidden.state, hidden.ref, untargetable, effectInitial).state);
    assert.equal(isForceDisarmed(web.state, hidden.ref), false);
    const ready = state => canActivate(state, skill.ref(ally.ref.get(state)), null);
    assert.equal(isForceDisarmed(web.state, token.ref), false);
    assert.equal(isForceDisarmed(web.state, ally.ref), true);
    assert.equal(isBlockFree(web.state, ally.ref), true);
    assert.equal(ready(web.state), false);

    const outside = advanceTo(relocate(web.state, ally.ref, [2, 1]), 1);
    assert.equal(ready(outside), true);
    assert.equal(isBlockFree(outside, ally.ref), false);
    assert.ok(web.ref.get(remove(outside, ally.ref, { reason: "RETREAT" })));

    const back = advanceTo(relocate(outside, ally.ref, [1, 1]), 2);
    assert.equal(isForceDisarmed(back, ally.ref), true);
    assert.equal(departure(remove(back, ally.ref, { reason: "RETREAT" }), web.ref), "DEATH");
});

test("Overlapping cocoons release independently and a summoned cocoon outlives its parent", () => {
    const parent = target(battle(), [4, 1]);
    const first = cocoon(parent.state);
    const definition = first.ref.get(first.state).definition;
    const both = spawn(first.state, definition, [1, 1], parent.ref, true);
    const second = ref(all(both).find(unit => unit.definition === definition && ref(unit) !== first.ref));
    const ally = target(remove(both, parent.ref, { reason: "DEATH", killer: null }), [1, 1], {
        ...operator, layer: { type: "AIR" },
    });
    const bound = advanceTo(ally.state, 1);
    assert.equal(isEnhanced(bound, first.ref), false);
    assert.equal(isEnhanced(bound, second), true);
    const onlySecond = remove(bound, first.ref, { reason: "DEATH", killer: ally.ref });
    assert.equal(isForceDisarmed(onlySecond, ally.ref), true);
    const remaining = deal(bound, createRequest({
        source: ally.ref, target: second, attackHit: "HIT", applyWay: "RANGED",
        parameters: { type: "TRUE", attack: { power: 20000 } },
    })).state;
    assert.equal(departure(remaining, second), "DEATH");
    assert.equal(isForceDisarmed(remaining, ally.ref), true);
    const free = remove(remaining, first.ref, { reason: "DEATH", killer: ally.ref });
    assert.equal(isForceDisarmed(free, ally.ref), false);
});

test("Binding Cocoon takes blockable max HP damage each second and expires even if protected", () => {
    const web = cocoon(battle());
    const hp = state => web.ref.get(state).vitality.health.hp;
    assert.equal(resolveTaunt(web.state, web.ref.get(web.state)), 2);
    assert.equal(isTeleportImmune(web.state, web.ref), true);
    const before = advanceTo(web.state, 29);
    assert.equal(hp(before), 20000);
    assert.equal(hp(advanceTo(before, 30)), 19200);

    const protectedWeb = install(before, web.ref, blockOnce(), effectInitial).state;
    const last = advanceTo(protectedWeb, 749);
    assert.equal(hp(last), 1600);
    assert.deepEqual(web.ref.get(last).position, [1, 1]);
    assert.equal(departure(advanceTo(last, 750), web.ref), "EXPIRED");
});
