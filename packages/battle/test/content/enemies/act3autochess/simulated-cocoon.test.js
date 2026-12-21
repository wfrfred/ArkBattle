// Contract: [假想敌：茧](../../../../../../docs/content/enemies/act3autochess/simulated-cocoon.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { isEnhanced } from "../../../../dist/content/enemies/act3autochess/binding-cocoon/unit.js";
import { rainingSide } from "../../../../dist/content/enemies/act3autochess/simulated-cocoon/rain.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { untargetable } from "../../../../dist/core/effects/visibility.js";
import { resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { all, ref, relocate, remove } from "../../../../dist/core/unit/index.js";
import { vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const ally = (state, position, extra = {}) => target(state, position, {
    side: { value: "ALLY" }, ...extra,
});
const operator = { profession: { base: "GUARD", sub: "LORD", extra: [] } };
const hp = (state, unit) => unit.ref.get(state).vitality.health.hp;
const webs = state => all(state).filter(unit => unit.definition.id === "enemy_9036_acweb").toArray();

function boss(enhanced, rngState = 7) {
    return spawnEnemy(battle([], { columns: 13, rngState }),
        enhanced ? "enemy_9035_acspider_2" : "enemy_9035_acspider", "WALK");
}

function hit(state, unit, power, type = "TRUE") {
    return deal(state, createRequest({
        source: null, target: unit.ref, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } },
    })).state;
}

test("normal volleys take the highest current HP on each side and exclude the center", () => {
    const bossUnit = boss(false);
    const wounded = ally(bossUnit.state, [2, 1], { vitality: vitality(12000) });
    let state = hit(wounded.state, wounded, 4000);
    const selected = [];
    for (const x of [3, 4, 5, 9]) {
        const unit = ally(state, [x, 1]);
        selected.push(unit);
        state = unit.state;
    }
    const center = ally(state, [6, 1]);
    const after = advanceTo(center.state, 55);
    assert.equal(hp(after, wounded), 8000);
    assert.equal(hp(after, center), 10000);
    for (const unit of selected) assert.equal(hp(after, unit), 9500);
    assert.deepEqual(bossUnit.ref.get(after).position, [1, 1]);
});

test("enhanced attacks reach a fourth ally and poison persists after the shooter dies", () => {
    const enemy = boss(true);
    const fourth = ally(enemy.state, [2, 1], { vitality: vitality(9000) });
    let state = fourth.state;
    for (const x of [3, 4, 5]) state = ally(state, [x, 1]).state;
    const struck = advanceUntil(state, s => hp(s, fourth) < 9000, 30);
    const gone = remove(struck, enemy.ref, { reason: "DEATH", killer: null });
    assert.equal(hp(advanceTo(gone, gone.tick + 29), fourth), 8500);
    assert.equal(hp(advanceTo(gone, gone.tick + 30), fourth), 8450);
    assert.equal(hp(advanceTo(gone, gone.tick + 190), fourth), 8250);
});

test("dodge requires a strict threshold and a second crossed threshold extends coverage on the next check", () => {
    const enemy = boss(false);
    const loss = (state, type) => hp(state, enemy) - hp(hit(state, enemy, 1000, type), enemy);
    const boundary = advanceTo(hit(enemy.state, enemy, 30000), 31);
    assert.equal(loss(boundary, "PHYSICAL"), 200);
    const below = hit(boundary, enemy, 30001);
    assert.equal(loss(below, "PHYSICAL"), 200);
    const crossed = hit(below, enemy, 1);
    assert.equal(loss(crossed, "PHYSICAL"), 0);
    assert.equal(loss(crossed, "ARTS"), 0);
    assert.equal(loss(crossed, "TRUE"), 1000);
    assert.equal(loss(advanceTo(crossed, 490), "ARTS"), 0);
    assert.equal(loss(advanceTo(crossed, 520), "ARTS"), 700);
    const single = hit(hit(boundary, enemy, 1), enemy, 1);
    assert.equal(loss(advanceTo(single, 490), "ARTS"), 700);
});

test("only enhanced dodge blocks a roll between 50 and 80 percent", () => {
    for (const enhanced of [false, true]) {
        const enemy = boss(enhanced, 1);
        const ready = advanceTo(hit(enemy.state, enemy, 30001), 31);
        const struck = hit(ready, enemy, 1000, "ARTS");
        assert.equal(hp(ready, enemy) - hp(struck, enemy), enhanced ? 0 : 700);
    }
});

test("Net samples operators on release, tracking the current tile across shooter death", () => {
    const enemy = boss(true);
    const muted = install(advanceTo(enemy.state, 450), enemy.ref, silence, effectInitial);
    const lost = ally(muted.state, [11, 1], operator);
    const late = ally(advanceTo(lost.state, 470), [10, 1], operator);
    const token = ally(late.state, [8, 1]);
    let state = advanceTo(token.state, 485);
    assert.equal(webs(state).length, 0);
    state = remove(state, enemy.ref, { reason: "DEATH", killer: null });
    state = remove(state, lost.ref, { reason: "RETREAT" });
    const arrived = advanceTo(relocate(state, late.ref, [9, 0]), 530);
    const children = webs(arrived);
    assert.deepEqual(children.map(unit => unit.position), [[9, 0]]);
    assert.equal(isEnhanced(arrived, ref(children[0])), true);
    assert.equal(hp(arrived, late), 10000);
});

test("Net caps each side independently in both variants", () => {
    for (const enhanced of [false, true]) {
        const enemy = boss(enhanced);
        let state = advanceTo(enemy.state, 450);
        for (const x of [2, 3, 4, 5, 6, 7, 8, 9, 10]) state = ally(state, [x, 1], operator).state;
        const arrived = advanceTo(state, 525);
        const children = webs(arrived);
        assert.equal(children.filter(unit => unit.position[0] < 6).length, enhanced ? 3 : 2);
        assert.equal(children.filter(unit => unit.position[0] > 6).length, enhanced ? 3 : 2);
        assert.ok(children.every(unit => unit.position[0] !== 6 && isEnhanced(arrived, ref(unit)) === enhanced));
    }
});

test("rain precedes Net, reaches untargetable airborne entrants and clears on exit or source death", () => {
    const enemy = boss(true);
    const left = ally(advanceTo(enemy.state, 750), [2, 1], operator);
    const right = ally(left.state, [8, 1], operator);
    const active = advanceUntil(right.state, s => rainingSide(s, enemy.ref) === "LEFT", 60);
    assert.equal(webs(active).length, 0);
    const flyer = ally(active, [3, 1], {
        layer: { type: "AIR" },
        action: { ...actionAttributes(100, 1), definitions: [], engagementAttack: null },
    });
    const hidden = install(flyer.state, flyer.ref, untargetable, effectInitial);
    const speed = state => resolveSpeed(flyer.ref.get(state));
    const entered = advanceTo(hidden.state, active.tick + 1);
    assert.equal(speed(entered), 50);
    assert.equal(hp(advanceTo(entered, entered.tick + 14), flyer), 10000);
    const pulse = advanceTo(entered, entered.tick + 15);
    assert.equal(hp(pulse, flyer), 9925);
    assert.equal(hp(pulse, right), 10000);
    const outside = advanceTo(relocate(pulse, flyer.ref, [7, 1]), pulse.tick + 1);
    assert.equal(speed(outside), 100);
    const back = advanceTo(relocate(outside, flyer.ref, [3, 1]), outside.tick + 1);
    assert.equal(speed(back), 50);
    assert.equal(speed(remove(back, enemy.ref, { reason: "DEATH", killer: null })), 100);
});

test("rain skips an empty side and alternates when both sides become eligible", () => {
    const enemy = boss(true);
    const hidden = ally(advanceTo(enemy.state, 750), [2, 1]);
    const unavailable = install(hidden.state, hidden.ref, untargetable, effectInitial);
    const waiting = advanceTo(unavailable.state, 820);
    assert.equal(rainingSide(waiting, enemy.ref), null);
    const right = ally(waiting, [8, 1], { vitality: vitality(100000) });
    const current = state => rainingSide(state, enemy.ref);
    const rain = advanceUntil(right.state, state => current(state) === "RIGHT", 60);
    const dry = advanceTo(rain, rain.tick + 750);
    assert.equal(current(dry), null);
    const left = ally(dry, [2, 1]);
    assert.equal(current(advanceTo(left.state, dry.tick + 300)), "LEFT");
    assert.equal(current(advanceTo(dry, dry.tick + 300)), "RIGHT");
});
