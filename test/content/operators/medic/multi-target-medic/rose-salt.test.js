// Contract: [RoseSalt](../../../../../docs/content/operators/medic/multi-target-medic/rose-salt.md).
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import {
    target,
    placeOperator,
    advanceTo,
    chargeAndRequest,
    near,
} from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/parameters.js";
import { create } from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { TICKS_PER_SECOND } from "../../../../../dist/core/tick.js";
import { resolveBaseInterval } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { barrier, invincible } from "../../../../../dist/core/effects/protection/index.js";

const configuration = {
    elite: 2,
    level: 80,
    potential: 1,
    trust: 100,
    skillIndex: 1,
    skillLevel: 10,
    module: { id: "uniequip_002_rosesa", level: 3 },
};
const p = resolve(configuration, tables);
const ally = (state, position, profession = { base: "GUARD", sub: "FIGHTER", extra: [] }) =>
    target(state, position, { side: { value: "ALLY" }, profession });
const hp = (state, ref) => ref.get(state).vitality.health.hp;
function hit(state, receiver, type, power, attackType = "NORMAL") {
    const request = damage.createRequest({
        attackHit: null,
        source: null,
        target: receiver,
        applyWay: "NONE",
        attackType,
        parameters: { type, attack: { power } },
    });
    return damage.applyDamage(request, damage.calculateDamage(state, request, null), null).state;
}
function heal(state, receiver, power) {
    const request = { source: null, target: receiver, parameters: { power, multiplier: 1 } };
    return healing.applyHealing(request, healing.calculateHealing(state, request, null), null)
        .state;
}

test("Healing talent scales the recipient's ordinary healing only in range", () => {
    const host = placeOperator(battle(), create(p), [1, 1]);
    const friend = ally(host.state, [2, 1]);
    const token = ally(friend.state, [2, 2], { base: "TOKEN", sub: null, extra: [] });
    const outside = ally(token.state, [7, 1]);
    let state = advanceTo(outside.state, 1);
    near(resolveAttack(state, host.ref.get(state)), p.attributes.attack * (1 + p.talent.attack));
    for (const ref of [friend.ref, token.ref, outside.ref]) state = hit(state, ref, "TRUE", 1000);
    state = heal(heal(heal(state, friend.ref, 100), token.ref, 100), outside.ref, 100);
    near(hp(state, friend.ref), 9000 + 100 * p.talent.healingScale);
    near(hp(state, token.ref), 9100);
    near(hp(state, outside.ref), 9100);
    state = remove(state, host.ref, { reason: "RETREAT" });
    const before = hp(state, friend.ref);
    state = heal(state, friend.ref, 100);
    near(hp(state, friend.ref), before + 100);
});

test("Deferred damage is split into independent loss clocks which survive skill end and departure", () => {
    const host = placeOperator(battle(), create(p), [1, 1]);
    const friend = ally(host.state, [2, 1]);
    const outside = ally(friend.state, [7, 1]);
    let state = chargeAndRequest(outside.state, host.ref, 100);
    const started = state.tick;
    state = advanceTo(state, started + 10);
    near(resolveBaseInterval(host.ref.get(state)), p.attributes.baseAttackTime * TICKS_PER_SECOND);
    state = hit(state, friend.ref, "PHYSICAL", 100);
    near(hp(state, friend.ref), 9900);
    state = heal(state, friend.ref, 100);
    near(hp(state, friend.ref), 10000);
    state = advanceTo(state, started + 11);
    const activated = skills.ref(host.ref.get(state).skill.activation);
    near(
        resolveBaseInterval(host.ref.get(state)),
        p.attributes.baseAttackTime * TICKS_PER_SECOND + p.skill.intervalDeltaTicks,
    );
    const permanent = {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    };
    state = effects.install(state, host.ref, disarm, permanent).state;
    state = effects.install(state, friend.ref, barrier(100), permanent).state;
    const start = state.tick;
    state = hit(state, friend.ref, "PHYSICAL", 100);
    near(hp(state, friend.ref), 10000);
    state = hit(state, friend.ref, "PHYSICAL", 500);
    near(hp(state, friend.ref), 10000 - 500 * (1 - p.skill.ratio));
    state = advanceTo(state, start + 15);
    state = hit(state, friend.ref, "ARTS", 200, "ADDITION");
    near(hp(state, friend.ref), 10000 - 700 * (1 - p.skill.ratio));
    state = hit(state, friend.ref, "TRUE", 100);
    state = hit(state, outside.ref, "PHYSICAL", 100);
    near(hp(state, friend.ref), 9900 - 700 * (1 - p.skill.ratio));
    near(hp(state, outside.ref), 9900);
    state = skills.finish(state, activated);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = effects.install(state, friend.ref, invincible, permanent).state;
    const before = hp(state, friend.ref);
    state = advanceTo(state, start + p.skill.intervalTicks + 1);
    near(hp(state, friend.ref), before - (500 * p.skill.ratio) / 5);
    state = advanceTo(state, start + 15 + p.skill.intervalTicks + 1);
    near(hp(state, friend.ref), before - (700 * p.skill.ratio) / 5);
    state = advanceTo(state, start + 15 + p.skill.lossTicks + 1);
    near(hp(state, friend.ref), before - 700 * p.skill.ratio);
});
