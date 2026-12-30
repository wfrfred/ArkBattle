// Contract: [Zaaro](../../../../../../docs/content/enemies/act21side/zaaro.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionAttributes } from "../../../../dist/content/common/capabilities.js";
import { acquire, calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { createRequest, deal } from "../../../../dist/core/battle/resource/hp/damage/index.js";
import { registerWait } from "../../../../dist/core/battle/schedule/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { hasImmunity, stunImmunity } from "../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../dist/core/effects/protection/index.js";
import { resolveAttackPeriod, resolveSpeed } from "../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { canRetreat } from "../../../../dist/core/unit/capability/deployable/index.js";
import { modify } from "../../../../dist/core/unit/capability/skill/index.js";
import { remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { attribute } from "../../../helpers/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function zaaro(state = battle(), level = 0) {
    return spawnEnemy(state, "enemy_1535_wlfmster", "WALK", { level, destination: null });
}

function ally(state, x) {
    const tile = [x, 1];
    return target(state, tile, {
        side: { value: "ALLY" },
        action: { ...actionAttributes(100, 1), engagementAttack: null, definitions: [] },
        occupancy: { slot: "OCCUPANT" },
        deployable: { placement: "ALL", refund: null, placementRestrictions: [], retreatRestrictions: [] },
    }, { occupancy: { tile, direction: "RIGHT" } });
}

function hit(state, victim, power, type = "TRUE") {
    return deal(state, createRequest({
        source: null, target: victim, attackHit: null, applyWay: "NONE",
        parameters: { type, attack: { power } },
    })).state;
}

test("FearCage spends TIME SP once, bleeds three victims independently and waits after a strict HP break", () => {
    const wolf = zaaro();
    const allies = [];
    let state = wolf.state;
    for (const x of [3, 4, 5, 6]) {
        const next = ally(state, x);
        allies.push(next.ref);
        state = next.state;
    }
    state = advanceTo(state, 1649);
    assert.equal(wolf.ref.get(state).skill.sp.value, 54);
    state = advanceTo(state, 1650);
    assert.equal(wolf.ref.get(state).skill.sp.value, 0);
    state = advanceTo(hit(state, wolf.ref, 3500), 1811);
    const trapped = allies.filter(unit => !canRetreat(state, unit));
    assert.equal(trapped.length, 3);
    const [one, two, three] = trapped;
    assert.equal(resolveSpeed(one.get(state)), 30);
    state = advanceTo(state, 1841);
    assert.equal(one.get(state).vitality.health.hp, 9925);
    state = advanceTo(state, 1871);
    assert.equal(one.get(state).vitality.health.hp, 9775);
    const before = wolf.ref.get(state).skill.sp.value;
    state = remove(state, one, { reason: "DEATH", killer: null });
    assert.equal(wolf.ref.get(state).skill.sp.value, before + 5);
    state = hit(state, wolf.ref, 7000);
    assert.equal(canRetreat(state, two), false);
    state = hit(state, wolf.ref, 1);
    assert.equal(canRetreat(state, two), true);
    assert.equal(resolveSpeed(three.get(state)), 100);
    assert.equal(wolf.ref.get(state).skill.sp.value, before + 15);
    state = advanceTo(modify(state, wolf.ref, 55, true).state, state.tick + 210);
    assert.equal(wolf.ref.get(state).skill.sp.value, 55);
    assert.equal(wolf.ref.get(advanceTo(state, state.tick + 1)).skill.sp.value, 0);
});

test("FearCage takes priority over a blocker strike but leaves normal attacks available afterwards", () => {
    const wolf = zaaro();
    const guard = target(wolf.state, [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, calculateOffset, rule: blocker.ground, restrictions: [] },
    });
    const engaged = acquire(guard.state, guard.ref, wolf.ref);
    const charged = modify(engaged, wolf.ref, 55, true).state;
    const holding = advanceTo(charged, 194);
    assert.equal(guard.ref.get(holding).vitality.health.hp, 9925);
    assert.equal(guard.ref.get(advanceTo(holding, 195)).vitality.health.hp, 9125);
});

test("a cage locks another cast only until its last victim departs", () => {
    const wolf = zaaro();
    const first = ally(wolf.state, 4);
    let state = advanceTo(modify(first.state, wolf.ref, 55, true).state, 192);
    const next = ally(state, 5);
    state = advanceTo(modify(next.state, wolf.ref, 55, true).state, 200);
    assert.equal(wolf.ref.get(state).skill.sp.value, 55);
    state = remove(state, first.ref, { reason: "SCRIPT" });
    state = advanceTo(state, 201);
    assert.equal(wolf.ref.get(state).skill.sp.value, 0);
    state = advanceTo(state, 362);
    assert.equal(canRetreat(state, next.ref), false);
    const departed = remove(state, wolf.ref, { reason: "EXIT" });
    assert.equal(canRetreat(departed, next.ref), true);
    assert.equal(resolveSpeed(next.ref.get(departed)), 100);
});

test("lethal damage frees cages and wave waits, then the moving aura gives way to a protected double strike", () => {
    const wolf = zaaro();
    const guard = ally(wolf.state, 2);
    const other = target(guard.state, [6, 1]);
    let state = advanceTo(modify(other.state, wolf.ref, 55, true).state, 162);
    assert.equal(canRetreat(state, guard.ref), false);
    assert.equal(hasImmunity(state, wolf.ref, stunImmunity), true);
    state = hit(state, wolf.ref, 2000, "PHYSICAL");
    assert.equal(wolf.ref.get(state).vitality.health.hp, 34300);
    state = registerWait(registerWait(state, wolf.ref, "WAVE"), other.ref, "WAVE");
    const start = state.tick;
    state = hit(state, wolf.ref, 40000);
    assert.deepEqual(state.schedule.waiting, { wave: [], final: [wolf.ref, other.ref] });
    assert.equal(canRetreat(state, guard.ref), true);
    assert.equal(resolveSpeed(guard.ref.get(state)), 50);
    state = advanceTo(update(state, guard.ref, setPosition([4, 1])), start + 601);
    assert.equal(resolveSpeed(guard.ref.get(state)), 100);
    assert.equal(wolf.ref.get(state).vitality.health.hp, 17500);
    state = advanceTo(update(state, guard.ref, setPosition([2, 1])), start + 1200);
    assert.equal(resolveSpeed(guard.ref.get(state)), 50);
    state = advanceTo(state, start + 1201);
    assert.equal(resolveSpeed(guard.ref.get(state)), 100);
    assert.equal(wolf.ref.get(state).vitality.health.hp, 35000);
    assert.equal(resolveAttackPeriod(wolf.ref.get(state)), 75);
    assert.equal(hasImmunity(state, wolf.ref, stunImmunity), false);
    assert.equal(isInvincible(state, wolf.ref), true);
    state = advanceTo(state, start + 1225);
    assert.equal(guard.ref.get(state).vitality.health.hp, 8800);
    state = advanceTo(state, start + 1236);
    assert.equal(guard.ref.get(state).vitality.health.hp, 7600);
    state = advanceTo(state, start + 1501);
    assert.equal(isInvincible(state, wolf.ref), false);
    state = hit(state, wolf.ref, 2000, "PHYSICAL");
    assert.equal(wolf.ref.get(state).vitality.health.hp, 34000);
    assert.equal(wolf.ref.get(hit(state, wolf.ref, 40000)), undefined);
});

function device(state, filters, category = "DEVICE", id = "test/device") {
    return target(state, [7, 1], {
        id,
        tags: { groups: [], filters },
        targetable: { category, hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
        skill: { definition: {
            id: "test/controller", activation: null,
            initialize: current => ({ state: current, value: {} }),
            sp: { initial: 0, capacity: 1000, recovery: { type: "TIME" },
                recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
        } },
    });
}

test("WildCalling still occupies the caster when no eligible device can receive SP", () => {
    const fake = device(battle(), ["vgctrl_extra"], "DEVICE", "trap_092_vgctrl");
    const ordinary = device(fake.state, ["vgctrl"], "DEFAULT");
    const powerless = target(ordinary.state, [7, 1], {
        tags: { groups: [], filters: ["vgctrl"] },
        targetable: { category: "DEVICE", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
        skill: { definition: { id: "test/no-sp", sp: null, activation: null,
            initialize: state => ({ state, value: {} }) } },
    });
    const wolf = zaaro(powerless.state);
    const state = advanceTo(hit(wolf.state, wolf.ref, 40000), 1400);
    assert.equal(fake.ref.get(state).skill.sp.value, 0);
    assert.equal(ordinary.ref.get(state).skill.sp.value, 0);
    assert.ok(wolf.ref.get(state).action.actions.get("WildCalling").execution);
});

test("a real vgctrl tag receives passive SP through rebirth and additional pulses until the aura interrupts", () => {
    const earlier = device(battle(), ["vgctrl"]);
    const controller = device(earlier.state, ["vgctrl"]);
    const wolf = zaaro(controller.state, 1);
    let state = advanceTo(wolf.state, 31);
    assert.equal(controller.ref.get(state).skill.sp.value, 1);
    state = hit(state, wolf.ref, 50000);
    state = advanceTo(state, 1381);
    const calling = current => wolf.ref.get(current).action.actions.get("WildCalling");
    assert.equal(calling(state).execution, null);
    assert.equal(controller.ref.get(state).skill.sp.value, 46);
    state = advanceTo(state, 1412);
    assert.ok(calling(state).execution);
    assert.equal(earlier.ref.get(state).skill.sp.value, 0);
    assert.equal(controller.ref.get(state).skill.sp.value, 47 + 35);
    const complete = advanceTo(state, 1547);
    assert.equal(controller.ref.get(complete).skill.sp.value, 51 + 5 * 35);
    assert.equal(calling(complete).execution, null);
    const ready = advanceTo(complete, 2746);
    assert.equal(calling(ready).execution, null);
    assert.ok(calling(advanceTo(ready, 2747)).execution);

    state = install(state, wolf.ref, {
        id: "vgctrl_s[aura]", group: null, initialize: () => ({}),
    }, effectInitial).state;
    state = advanceTo(state, 1427);
    assert.equal(calling(state).execution, null);
    assert.equal(controller.ref.get(advanceTo(state, 1501)).skill.sp.value, 50 + 35);
    assert.equal(calling(advanceTo(state, 2627)).execution, null);
});
