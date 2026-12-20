// Contract: [陷落雪祀](../../../../../../docs/content/enemies/rogue-3/fallen-snowpriest.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { standardLocomotion } from "../../../../dist/content/enemies/common/movement.js";
import { receiving } from "../../../../dist/core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../dist/core/common/modifier.js";
import { forHost } from "../../../../dist/core/effect/index.js";
import { isCold } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { setHitRateContribution } from "../../../../dist/core/unit/capability/offense/index.js";
import { setHook, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";

function priest() {
    return spawnEnemy(battle(), "enemy_2050_smsha", "WALK", { destination: null });
}

test("the cold chain attenuates across three opposing targets", () => {
    const caster = priest();
    let state = caster.state;
    const allies = [];
    for (const x of [4, 5.2, 6.4, 7.6]) {
        const ally = target(state, [x, 1], { side: { value: "ALLY" } });
        allies.push(ally.ref);
        state = ally.state;
    }
    const hit = advanceTo(state, 30);
    for (const [i, ally] of allies.entries()) {
        near(ally.get(hit).vitality.health.hp, 10000 - (i < 3 ? 600 * 0.85 ** i : 0));
        assert.equal(isCold(hit, ally), i < 3);
    }
});

test("the priest damages and accelerates its own side without jumping back to itself", () => {
    const caster = priest();
    const first = target(caster.state, [1.5, 1], {
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
        locomotion: standardLocomotion(1),
    }, { locomotion: { mode: "WALK" } });
    const second = target(first.state, [2.7, 1]);
    const third = target(second.state, [3.9, 1]);
    const observed = update(third.state, first.ref, setHook(receiving, {
        id: "test/gift", priority: 0,
        invoke(state, { request }, value) {
            assert.equal(request.source, caster.ref);
            assert.equal(request.killer, caster.ref);
            return { state, value };
        },
    }));
    const ready = advanceTo(observed, 449);
    assert.equal(first.ref.get(ready).vitality.health.hp, 10000);
    const hit = advanceTo(ready, 480);
    for (const unit of [first, second, third]) {
        assert.equal(unit.ref.get(hit).vitality.health.hp, 9940);
        assert.ok(forHost(hit, unit.ref).some(effect => effect.source === caster.ref));
    }
    assert.equal(caster.ref.get(hit).vitality.health.hp, 40000);
    const boosted = first.ref.get(hit);
    assert.equal(resolveSpeed(boosted), 200);
    near(resolve(boosted.definition.locomotion.speed, boosted.locomotion.speed, hit, boosted), 2 / 30);
    assert.equal(resolveSpeed(first.ref.get(advanceTo(hit, 780))), 100);
});

test("a missed chain suppresses cold but still grants the speed buff", () => {
    const caster = priest();
    const missed = update(caster.state, caster.ref, setHitRateContribution("ARTS", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const opponent = target(missed, [2, 1], { side: { value: "ALLY" } });
    const ally = target(opponent.state, [3, 1], {
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
    });
    const first = advanceTo(ally.state, 30);
    assert.equal(isCold(first, opponent.ref), false);
    const recipient = ally.ref.get(advanceTo(first, 540));
    assert.equal(recipient.vitality.health.hp, 10000);
    assert.equal(resolveSpeed(recipient), 200);
});
