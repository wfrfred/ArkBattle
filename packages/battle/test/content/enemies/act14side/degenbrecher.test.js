// Contract: [锏](../../../../../../docs/content/enemies/act14side/degenbrecher.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { damage } from "../../../../dist/core/battle/targeting/index.js";
import { forHost, install, remove, setStartedHook } from "../../../../dist/core/effect/index.js";
import { createAttract, isBlockFree, isForceDisarmed } from "../../../../dist/core/effects/abnormal/index.js";
import { invincibleRestriction } from "../../../../dist/core/effects/protection/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { activeContext, reassign } from "../../../../dist/core/unit/capability/route/index.js";
import { modify } from "../../../../dist/core/unit/capability/skill/index.js";
import { update } from "../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, near, target } from "../../../helpers/scenario.js";
import { definition } from "../../../helpers/skill.js";

const ally = { side: { value: "ALLY" } };
const armored = { ...ally, vitality: vitality(10000, { defense: attribute(500) }) };
const defender = {
    ...armored,
    blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
};
const boss = (destination = null, level = 0) =>
    spawnEnemy(battle(), "enemy_1525_blkswb", "WALK", { destination, level });
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const hit = (state, ref, power = 50000) => deal(state, createRequest({
    source: null, target: ref, attackHit: null, applyWay: "NONE",
    parameters: { type: "TRUE", attack: { power } },
})).state;

test("rebirth restores health in the last half, then hides and protects the same enemy once", () => {
    const { state, ref } = boss(null, 1);
    const observer = target(state, [3, 1], ally);
    const visible = s => damage(observer.ref.get(s))(s)(ref.get(s));
    assert.equal(visible(observer.state), true);
    const waiting = hit(observer.state, ref);
    assert.equal(hp(advanceTo(waiting, 76), ref), 1);
    near(hp(advanceTo(waiting, 101), ref), 15000);
    const returned = advanceTo(waiting, 151);
    assert.equal(hp(returned, ref), 45000);
    assert.equal(visible(returned), false);
    assert.equal(hp(hit(advanceTo(returned, 450), ref), ref), 45000);
    const vulnerable = hit(advanceTo(returned, 451), ref, 1);
    assert.equal(visible(vulnerable), false);
    assert.equal(ref.get(hit(vulnerable, ref)), undefined);
});

test("both blinks leave delayed damage on the actual blocker and the second restores stealth after release", () => {
    const { state, ref } = boss([7, 1]);
    const guard = target(state, [1, 1], defender);
    const other = target(guard.state, [2, 1], ally);
    const blocked = acquire(other.state, guard.ref, ref);
    const blink = advanceTo(blocked, 1);
    near(ref.get(blink).position[0], 2.5, 0.03);
    assert.ok(isBlockFree(blink, ref));
    assert.equal(hp(advanceTo(blink, 9), guard.ref), 10000);
    const after = advanceTo(blink, 10);
    assert.equal(hp(after, guard.ref), 9150);
    assert.equal(hp(after, other.ref), 10000);

    const back = advanceTo(hit(after, ref), 161);
    const next = target(back, ref.get(back).position, defender);
    const visible = s => damage(next.ref.get(s), rule => rule === invincibleRestriction)(s)(ref.get(s));
    assert.equal(visible(next.state), false);
    const caught = acquire(next.state, next.ref, ref);
    assert.equal(visible(caught), true);
    const again = advanceTo(caught, 171);
    assert.equal(hp(again, next.ref), 8300);
    assert.equal(visible(advanceTo(again, 251)), true);
    assert.equal(visible(advanceTo(again, 252)), false);
});

test("a blink can advance only the route plan sampled before the blocker receives the mark", () => {
    const { state, ref } = boss([7, 1]);
    const main = ref.get(state).route.main;
    const checkpoints = [[1, 1], [2, 1]].map(position => ({
        type: "MOVE", position, offset: [0, 0], randomizeOffset: false,
    }));
    const routed = update(state, ref, reassign(main.ref, { ...main.plan, checkpoints }));
    const guard = target(routed, [1, 1], defender);
    const listener = install(guard.state, guard.ref, {
        id: "test/redirect", group: null, initialize: () => ({}),
    }, effectInitial);
    function reactToMark(react) {
        const ready = setStartedHook(listener.state, listener.value, {
            id: "test/redirect", priority: 0,
            accepts: (s, incoming) => incoming.get(s).definition.id === "degenbrecher/blink-damage",
            invoke: s => ({ state: react(s), value: undefined }),
        });
        return advanceTo(acquire(ready, guard.ref, ref), 1);
    }
    const blink = reactToMark(s => install(s, ref, createAttract([0, 1]), effectInitial).state);
    const owner = ref.get(blink);
    near(owner.position[0], 2.5, 0.03);
    assert.equal(owner.route.main.index, 2);
    assert.deepEqual(activeContext(owner).current.position, [0, 1]);

    const replaced = reactToMark(s => update(s, ref, reassign(main.ref, main.plan)));
    near(ref.get(replaced).position[0], 1, 0.03);
    assert.equal(hp(advanceTo(replaced, 10), guard.ref), 9050);
});

test("normal and circular strikes penetrate only the current blocker and both double after rebirth", () => {
    const { state, ref } = boss();
    for (const reborn of [false, true]) {
        const start = reborn ? advanceTo(hit(state, ref), 151) : state;
        const guard = target(start, [1, 1], defender);
        const bystander = target(guard.state, [1, 2], { ...armored, layer: { type: "AIR" } });
        const held = acquire(bystander.state, guard.ref, ref);
        const first = advanceTo(held, start.tick + 20);
        const amount = reborn ? 1200 : 500;
        assert.equal(hp(first, guard.ref), 10000 - amount);
        const ready = reborn ? 600 : 450;
        const before = advanceTo(first, ready);
        assert.equal(hp(before, bystander.ref), 10000);
        const late = target(advanceTo(before, ready + 5), [2, 1], armored);
        const cast = advanceTo(late.state, ready + 25);
        assert.equal(hp(before, guard.ref) - hp(cast, guard.ref), amount);
        assert.equal(hp(cast, bystander.ref), reborn ? 9200 : 9600);
        assert.equal(hp(cast, late.ref), hp(cast, bystander.ref));
    }
});

test("strict HP thresholds spend crossed bands once and clear SP independently of forced changes", () => {
    const { state, ref } = boss();
    const ready = advanceTo(hit(state, ref), 451);
    const skill = definition();
    const unit = target(ready, [3, 1], {
        ...ally, skill: { definition: { ...skill, sp: { ...skill.sp, initial: 1 } } },
    });
    const outside = target(advanceTo(unit.state, 466), [4, 1], ally);
    const sp = s => unit.ref.get(s).skill.sp.value;
    const atQuarter = hit(outside.state, ref, 7000);
    assert.equal(sp(atQuarter), 1);
    const crossed = hit(atQuarter, ref, 8000);
    assert.equal(sp(crossed), 0);
    assert.equal(isForceDisarmed(crossed, unit.ref), true);
    assert.equal(isForceDisarmed(crossed, outside.ref), false);
    assert.equal(forHost(crossed, unit.ref).filter(e => e.definition.id === "degenbrecher/clear-sp").toArray().length, 1);
    const restored = modify(crossed, unit.ref, 1, true).state;
    const atThird = hit(restored, ref, 6000);
    assert.equal(sp(atThird), 1);
    const next = hit(atThird, ref, 1);
    assert.equal(sp(next), 0);
    const last = advanceTo(next, next.tick + 299);
    assert.equal(sp(last), 0);
    assert.equal(isForceDisarmed(last, unit.ref), true);
    const released = advanceTo(last, last.tick + 1);
    assert.equal(isForceDisarmed(released, unit.ref), false);
    assert.equal(sp(advanceTo(released, released.tick + 28)), 0);
    assert.equal(sp(advanceTo(released, released.tick + 29)), 1);
});

test("only an actual blizzard mark enables the periodic attack bonus across rebirth", () => {
    const { state, ref } = boss();
    const attack = s => resolveAttack(s, ref.get(s));
    const effect = { id: "blizzard_s[enemy]", group: null, initialize: () => ({}) };
    const other = install(state, ref, effect, effectInitial);
    const calm = advanceTo(other.state, 9);
    assert.equal(attack(calm), 900);
    const mark = install(calm, ref, { ...effect, id: "blizzard_s[mark]" }, effectInitial);
    assert.equal(attack(advanceTo(mark.state, 17)), 900);
    const snow = advanceTo(mark.state, 18);
    near(attack(snow), 1170);
    const back = advanceTo(hit(snow, ref), 169);
    assert.equal(attack(back), 1350);
    const clear = remove(back, mark.value, "EXPIRED");
    assert.equal(attack(advanceTo(clear, 178)), 900);
});
