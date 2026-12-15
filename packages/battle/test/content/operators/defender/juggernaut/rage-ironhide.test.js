// Contract: [Rage Ironhide](../../../../../../../docs/content/operators/defender/juggernaut/rage-ironhide.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/rage-ironhide/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/rage-ironhide/parameters.js";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import * as abnormal from "../../../../../dist/core/effects/abnormal/index.js";
import { allyUntargetable, camouflage } from "../../../../../dist/core/effects/visibility.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, removing, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndActivate, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const ally = { side: { value: "ALLY" } };
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const permanent = { source: null, scopes: [], enabled: true, resistable: false, durable: false, expiration: { type: "INFINITE" } };

function setup(overrides = {}) {
    const config = resolve({
        elite: 2, level: 60, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null, ...overrides,
    }, tables);
    const { state, ref: host } = placeOperator(battle(), create(config), [1, 1]);
    return { state, host, ...config.attributes };
}

test("Rage Ironhide's ordinary cleave extends at E2 and again at level 60, gaining one SP per release", () => {
    for (const level of [59, 60]) {
        const { state, host, attack } = setup({ level });
        const nearEnemy = target(state, [3, 1]);
        const farEnemy = target(nearEnemy.state, [4, 1]);
        const before = advanceTo(farEnemy.state, 17);
        near(hp(before, nearEnemy.ref), 10000);
        const hit = step(before, []);
        near(hp(hit, nearEnemy.ref), 10000 - attack);
        near(hp(hit, farEnemy.ref), level === 60 ? 10000 - attack : 10000);
        assert.equal(host.get(hit).skill.sp.value, 11);
    }
});

test("Rage Ironhide S1 can swing at allies alone, respecting allied untargetability and excluding himself", () => {
    const { state, host, maxHp, attack } = setup();
    const friendly = target(state, [2, 1], ally);
    const hidden = target(friendly.state, [3, 1], ally);
    const protectedState = install(hidden.state, hidden.ref, allyUntargetable, permanent).state;
    const idle = advanceTo(protectedState, 18);
    near(hp(idle, friendly.ref), 10000);
    const active = chargeAndActivate(idle, host, 5);
    const before = advanceTo(active.state, idle.tick + 12);
    near(hp(before, friendly.ref), 10000);
    const hit = step(before, []);
    near(hp(hit, friendly.ref), 10000 - attack * 3.2);
    near(hp(hit, hidden.ref), 10000);
    near(hp(hit, host), maxHp * 2);
});

test("Rage Ironhide S1 reserves blocked targets before sharing four places by hatred across both sides", () => {
    const { state, host } = setup();
    const blocked = target(state, [1.2, 1], {
        blockable: { volume: 1, restrictions: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-1, -2, 2), restrictions: [] },
    });
    const enemy = target(blocked.state, [2, 1]);
    const extra = target(enemy.state, [2.1, 1]);
    const first = target(extra.state, [3, 1], {
        ...ally, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    const second = target(first.state, [4, 1], {
        ...ally, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(1, -2, 2), restrictions: [] },
    });
    const active = chargeAndActivate(acquire(second.state, host, blocked.ref), host, 5);
    const hit = advanceTo(active.state, 13);
    for (const victim of [blocked, first, second, enemy]) {
        near(hp(hit, victim.ref), 10000 - resolveAttack(hit, host.get(hit)));
    }
    near(hp(hit, extra.ref), 10000);
});

test("Rage Ironhide S1 preserves HP fraction on entry and exit and confines its six immunities to the activation", () => {
    const { state, host, maxHp } = setup();
    const wound = (state, amount) => damage(state, {
        source: null, target: host, attackHit: null, parameters: parameters(amount, "TRUE"),
    }).state;
    const active = chargeAndActivate(wound(state, maxHp / 2), host, 5);
    near(hp(active.state, host), maxHp);
    const hurt = wound(active.state, 200);
    const ended = finish(hurt, active.value);
    near(hp(ended, host), maxHp / 2 - 100);
    for (const effect of [abnormal.stunImmunity, abnormal.frozenImmunity, abnormal.silenceImmunity,
        abnormal.levitateImmunity, abnormal.sleepImmunity, abnormal.dozeImmunity]) {
        assert.equal(abnormal.hasImmunity(active.state, host, effect), true);
        assert.equal(abnormal.hasImmunity(ended, host, effect), false);
    }
    assert.equal(abnormal.hasImmunity(active.state, host, abnormal.coldImmunity), false);
});

test("Rage Ironhide's death blast samples ground and air after 0.7s using ATK at death, never on retreat", () => {
    const { state, host, attack } = setup({ module: { id: "uniequip_002_acrbot", level: 3 } });
    const leaving = target(state, [2, 1]);
    const ground = target(leaving.state, [1, 2], { vitality: vitality(1) });
    let killer;
    const observed = update(ground.state, ground.ref, setHook(removing, {
        id: "observe-blast", priority: 0,
        invoke(state, departure) {
            killer = departure.killer;
            return { state, value: undefined };
        },
    }));
    const friendly = target(observed, [0, 1], ally);
    const air = target(friendly.state, [4, 1], { layer: { type: "AIR" } });
    const hidden = install(air.state, air.ref, camouflage, permanent).state;
    const active = chargeAndActivate(hidden, host, 5);
    const retreat = remove(active.state, host, { reason: "RETREAT" });
    near(hp(advanceTo(retreat, 22), ground.ref), 1);
    const dead = damage(active.state, {
        source: leaving.ref, target: host, attackHit: "HIT", parameters: parameters(20000, "TRUE"),
    }).state;
    assert.equal(host.get(dead), undefined);
    const before = advanceTo(dead, 21);
    near(hp(before, ground.ref), 1);
    const moved = update(before, leaving.ref, setPosition([3, 1]));
    const hit = step(update(moved, air.ref, setPosition([2.7, 1])), []);
    near(hp(hit, leaving.ref), 10000);
    near(hp(hit, friendly.ref), 10000);
    assert.equal(killer, host);
    near(hp(hit, air.ref), 10000 - 2 * attack * 3.2);
    assert.ok(abnormal.isStunned(hit, air.ref));
    const last = advanceTo(hit, 231);
    assert.ok(abnormal.isStunned(last, air.ref));
    assert.equal(abnormal.isStunned(step(last, []), air.ref), false);
});
