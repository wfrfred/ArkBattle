// Contract: [遥](../../../../../../../docs/content/operators/supporter/abjurer/haruka.md)
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import { attribute } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    deployOperator,
    placeOperator,
    near,
    target,
} from "../../../../helpers/scenario.js";
import * as unit from "../../../../../dist/content/operators/supporter/abjurer/haruka/unit.js";
import { resolve } from "../../../../../dist/content/operators/supporter/abjurer/haruka/parameters.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { redeployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install, remove as removeEffect, setStartedHook } from "../../../../../dist/core/effect/index.js";
import { barrier, healFree } from "../../../../../dist/core/effects/protection/index.js";
import { applyLevitate, hasEffectiveLevitate, levitate, levitateImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    resolveAttack,
    setAttackContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import { increaseHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { ally, base, hit, hp, protection } from "./scenario.js";

const y = { id: "uniequip_002_haruka", level: 3 };
function setup(skillIndex, module = null) {
    const p = resolve({ ...base, skillIndex, module }, tables);
    return { ...placeOperator(battle(), unit.create(p), [2, 1]), attack: p.attributes.attack };
}
function start(state, ref) {
    return advanceUntil(chargeAndRequest(state, ref, 60), (s) => ref.get(s).skill.activation, 13);
}
function attach(state, target, definition) {
    return install(state, target, definition, {
        source: null,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

test("ShieldOnly can cover a full heal-free ally and spends the ordinary attack opportunity", () => {
    const host = setup(0);
    const friend = ally(host.state, [3, 1]);
    const covered = advanceTo(attach(friend.state, friend.ref, healFree), 16);
    near(protection(covered, friend.ref), 0.3);
    const enemy = target(covered, [4, 1]);
    const delayed = advanceTo(enemy.state, 48);
    assert.equal(hp(delayed, enemy.ref), 10000);
    const parallel = advanceTo(delayed, 64);
    near(protection(parallel, host.ref), 0.3);
    assert.equal(projectiles.all(parallel).toArray().length, 1);
});

test("Only hostile HP loss arms the bubble and burst uses live ATK or the original sample after retreat", () => {
    const host = setup(0);
    const friend = ally(host.state, [3, 1]);
    const enemy = target(friend.state, [7, 1]);
    let state = advanceTo(hit(enemy.state, friend.ref, 300), 16);
    state = hit(attach(state, friend.ref, barrier(100)), friend.ref, 100, enemy.ref);
    state = advanceTo(hit(state, friend.ref, 10, host.ref), 33);
    near(protection(state, friend.ref), 0.3);
    state = hit(state, friend.ref, 100, enemy.ref);
    state = update(
        state,
        host.ref,
        setAttackContribution({ id: "boost", group: null, value: [modifier({ addition: 200 })] }),
    );
    near(hp(advanceTo(state, 48), friend.ref), 590);
    const live = advanceTo(state, 49);
    near(hp(live, friend.ref), 590 + (host.attack + 200) * 0.25);
    assert.equal(protection(live, friend.ref), undefined);
    const gone = advanceTo(remove(state, host.ref, { reason: "RETREAT" }), 49);
    near(hp(gone, friend.ref), 590 + host.attack * 0.25);
});

test("S1 spreads from the old host outside Haruka's range, excluding the old host", () => {
    const host = setup(0);
    const friend = ally(host.state, [4, 1]);
    const next = ally(friend.state, [5, 1]);
    const enemy = target(next.state, [7, 1]);
    let state = advanceTo(hit(enemy.state, friend.ref, 600), 16);
    state = start(state, host.ref);
    state = advanceTo(hit(state, friend.ref, 100, enemy.ref), state.tick + 16);
    near(protection(state, next.ref), 0.3);
    assert.equal(protection(state, friend.ref), undefined);
});

test("S2 with Y launches three heals alongside two bubbles and splashes each received heal independently", () => {
    const host = setup(1, y);
    const a = ally(host.state, [3, 1]);
    const b = ally(a.state, [4, 1]);
    const c = ally(b.state, [3, 2]);
    const enemy = target(c.state, [4, 2], { layer: { type: "AIR" } });
    let state = hit(hit(hit(enemy.state, a.ref, 3), b.ref, 2), c.ref, 1);
    state = advanceUntil(
        start(state, host.ref),
        (s) => projectiles.all(s).toArray().length === 3,
        20,
    );
    near(protection(state, a.ref), 0.3);
    near(protection(state, b.ref), 0.3);
    assert.equal(protection(state, c.ref), undefined);
    state = advanceTo(state, state.tick + 10);
    near(hp(state, enemy.ref), 10000 - 3 * host.attack * 0.75 * 2);
    for (const friend of [a, b, c]) near(hp(state, friend.ref), 1000);
});

test("S2 turns even full-health burst reception into damage and rolls Y SP independently", () => {
    const host = setup(1, y);
    const friend = ally(host.state, [4, 1], {
        skill: {
            definition: {
                id: "recipient",
                sp: {
                    initial: 0,
                    capacity: 10,
                    recovery: { type: "ACTION", amount: 1 },
                    recoverySpeed: attribute(0),
                    recoveryMultiplier: attribute(1),
                },
                initialize: (state) => ({ state, value: {} }),
                activation: null,
            },
        },
    });
    const enemy = target(friend.state, [5, 1]);
    let state = advanceTo(start(enemy.state, host.ref), 30);
    state = hit(state, friend.ref, 50, enemy.ref);
    state = increaseHp(state, friend.ref, 50).state;
    state = advanceTo(state, 46);
    near(hp(state, enemy.ref), 10000 - host.attack * 0.25 * 2);
    assert.equal(friend.ref.get(state).skill.sp.value, 1);
});

test("S2 becomes permanent only on a second activation in the same deployment", () => {
    const p = resolve({ ...base, skillIndex: 1 }, tables);
    const host = deployOperator(unit, p, [2, 1]);
    const first = start(host.state, host.ref);
    near(resolveAttack(first, host.ref.get(first)), p.attributes.attack);
    const second = start(finish(first, host.ref.get(first).skill.activation.ref), host.ref);
    near(resolveAttack(second, host.ref.get(second)), p.attributes.attack * 1.4);
    assert.equal(host.ref.get(second).skill.activation.duration.type, "INFINITE");
    const next = redeployUnit(retreat(second, host.ref), {
        card: host.card,
        tilePosition: [2, 1],
        direction: "RIGHT",
        quote: null,
    });
    const again = start(next.state, next.value);
    assert.equal(next.value.get(again).skill.activation.duration.type, "TIME");
});

test("S3 launches healing at six ticks and applies its enhanced bubble at ten", () => {
    const host = setup(2);
    const friend = ally(host.state, [5, 1]);
    const state = start(hit(friend.state, friend.ref, 800), host.ref);
    const tick = host.ref.get(state).skill.activation.startedAtTick;
    const shot = advanceUntil(state, (s) => projectiles.all(s).some(() => true), 8);
    assert.equal(shot.tick - 1, tick + 6);
    assert.equal(protection(shot, friend.ref), undefined);
    const bubble = advanceTo(shot, tick + 11);
    near(protection(bubble, friend.ref), 0.6);
    near(protection(finish(bubble, host.ref.get(bubble).skill.activation.ref), friend.ref), 0.3);
});

function attacker(state, position, mass) {
    return target(
        state,
        position,
        {
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            shiftable: {
                massLevel: attribute(mass),
                restrictions: [],
                body: {
                    mass: 1,
                    frictionFactor: 0,
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                },
            },
        },
        { locomotion: { mode: "WALK" } },
    );
}

test("S3 enhances existing bubbles and counters two distant attackers before a single burst", () => {
    const host = setup(2);
    const friend = ally(host.state, [3, 1]);
    const a = attacker(friend.state, [6, 1], 1);
    const b = attacker(a.state, [7, 1], 4);
    let state = start(advanceTo(hit(b.state, friend.ref, 1), 16), host.ref);
    near(protection(state, friend.ref), 0.6);
    const tick = state.tick;
    state = hit(state, friend.ref, 100, a.ref, "ARTS");
    near(hp(state, friend.ref), 959);
    state = hit(advanceTo(state, tick + 4), friend.ref, 100, b.ref);
    assert.ok(hasEffectiveLevitate(state, a.ref) && hasEffectiveLevitate(state, b.ref));
    state = advanceTo(state, tick + 16);
    assert.equal(protection(state, friend.ref), undefined);
    near(hp(state, a.ref), 10000 - host.attack * 1.55 * 0.8);
    near(hp(state, b.ref), 10000);
    state = advanceTo(state, tick + 66);
    assert.ok(hasEffectiveLevitate(state, a.ref));
    assert.equal(hasEffectiveLevitate(state, b.ref), false);
    near(hp(state, b.ref), 10000 - 2 * host.attack * 1.55 * 0.8);
});

function onCounterStart(state, target, source, invoke) {
    return attach(state, target, {
        id: "observe-counter", group: null, initialize: () => ({}),
        onEnable: (battle, self) => setStartedHook(battle, self.ref, {
            id: "observe-counter", priority: 0,
            accepts(current, incoming) {
                const effect = incoming.get(current);
                return effect.definition === levitate && effect.source === source;
            },
            invoke,
        }),
    });
}

test("S3 rejects an immune attacker before levitation starts, even if immunity ends before the first pulse", () => {
    const host = setup(2);
    const friend = ally(host.state, [3, 1]);
    const enemy = attacker(friend.state, [6, 1], 1);
    const active = start(advanceTo(hit(enemy.state, friend.ref, 1), 16), host.ref);
    const immunity = install(active, enemy.ref, levitateImmunity, effectInitial);
    const observed = onCounterStart(immunity.state, enemy.ref, host.ref, () => {
        assert.fail("An immune attacker must not receive a levitation start");
    });
    const countered = hit(observed, friend.ref, 100, enemy.ref);
    const exposed = removeEffect(countered, immunity.value);
    assert.equal(hasEffectiveLevitate(exposed, enemy.ref), false);
    near(hp(advanceTo(exposed, exposed.tick + 16), enemy.ref), 10000);
});

test("An independent levitation replacing Haruka's counter does not inherit her damage pulses", () => {
    const host = setup(2);
    const friend = ally(host.state, [3, 1]);
    const enemy = attacker(friend.state, [6, 1], 1);
    let state = onCounterStart(enemy.state, enemy.ref, host.ref, (current, incoming) => {
        const cleared = removeEffect(current, incoming);
        return { state: applyLevitate(cleared, enemy.ref, friend.ref, 60), value: undefined };
    });
    state = start(advanceTo(hit(state, friend.ref, 1), 16), host.ref);
    state = hit(state, friend.ref, 100, enemy.ref, "ARTS");
    state = advanceTo(state, state.tick + 16);
    assert.ok(hasEffectiveLevitate(state, enemy.ref));
    near(hp(state, enemy.ref), 10000);
});
