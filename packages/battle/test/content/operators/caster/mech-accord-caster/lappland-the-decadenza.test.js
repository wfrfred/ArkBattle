// Contract: [Lappland the Decadenza](../../../../../../../docs/content/operators/caster/mech-accord-caster/lappland-the-decadenza.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/parameters.js";
import {
    create,
    createCard,
    createRosterEffects,
} from "../../../../../dist/content/operators/caster/mech-accord-caster/lappland-the-decadenza/unit.js";
import * as guard from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { resolve as resolveGuard } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { isSilenced, isFeared } from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as attributes from "../../../../../dist/core/unit/attribute.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { setTarget } from "../../../../../dist/core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";

const profile = {
    elite: 2,
    level: 90,
    potential: 6,
    trust: 100,
    skillLevel: 10,
    module: { id: "uniequip_002_whitw2", level: 3 },
};
const walking = {
    speed: attribute(1),
    halfBodyWidth: 0,
    steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
};
function setup(skillIndex) {
    const p = resolve({ ...profile, skillIndex }, tables);
    const unit = placeOperator(battle([], { rows: 12, columns: 16 }), create(p), [5, 5]);
    return { ...unit, p };
}

function hits(state, receiver) {
    return state.events.filter(
        (event) => event.type === "DAMAGE" && event.target === receiver,
    );
}

function traveller(state, position) {
    return target(
        state,
        position,
        {
            vitality: vitality(100000),
            route: { alwaysCheckCurrentPoint: true },
            locomotion: walking,
        },
        {
            locomotion: { mode: "WALK" },
            route: {
                plan: { startPosition: position, checkpoints: [], destination: null },
                offset: [0, 0],
            },
        },
    );
}

test("Pack Leader raises the ramp ceiling, silences and adds a third ordinary drone at successive intervals", () => {
    const host = setup(0);
    const interval = host.p.leader.interval;
    const enemy = target(advanceTo(host.state, interval), [7, 5], { vitality: vitality(1e6) });
    let state = enemy.state;
    for (let round = 1; round <= 7; round++) {
        state = advanceUntil(state, (s) => hits(s, enemy.ref).length > 0, 60);
        if (round >= 6)
            near(
                hits(state, enemy.ref)[1].amount,
                host.p.attributes.attack * (round === 6 ? 1.1 : 1.21),
            );
    }
    assert.equal(isSilenced(state, enemy.ref), false);
    state = advanceUntil(advanceTo(state, interval * 2), (s) => isSilenced(s, enemy.ref), 60);
    assert.equal(hits(state, enemy.ref).length, 3);
    state = advanceUntil(
        advanceTo(state, interval * 3),
        (s) => hits(s, enemy.ref).length === 4,
        90,
    );
    for (const drone of hits(state, enemy.ref).slice(1))
        near(drone.amount, host.p.attributes.attack * 1.21);
});

test("Siracusa gets SP from hand and FUN-X speed once per deployment on either activation or toggle", () => {
    const p = resolve({ ...profile, skillIndex: 0 }, tables);
    const other = resolveGuard({ ...profile, skillIndex: 0, level: 80, module: null }, tables);
    const initial = battle([], {
        rosterEffects: createRosterEffects(p),
        initialCards: [
            { definition: createCard(p), unitDefinition: create(p) },
            { definition: guard.createCard(other), unitDefinition: guard.create(other) },
        ],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [source, ally] = cards.all(initial, player(initial));
    const deploy = (state, card, tilePosition) =>
        deployUnit(state, { card: card.ref, tilePosition, direction: "RIGHT", quote: null });
    const teammate = deploy(initial, ally, [1, 1]);
    assert.equal(teammate.value.get(teammate.state).skill.sp.value, other.skill.sp.initial + 6);
    const first = deploy(teammate.state, source, [3, 1]);
    const state = chargeAndActivate(first.state, teammate.value, 100).state;
    near(resolveSpeed(teammate.value.get(state)), other.attributes.attackSpeed + 10);
    near(resolveSpeed(first.value.get(state)), p.attributes.attackSpeed);
    assert.equal(first.value.get(state).skill.sp.value, 6);
    const on = chargeAndRequest(state, first.value, 0);
    near(resolveSpeed(first.value.get(on)), p.attributes.attackSpeed + 10);
    const off = chargeAndRequest(on, first.value, 100);
    near(resolveSpeed(first.value.get(off)), p.attributes.attackSpeed + 10);
    const withdrawn = remove(off, first.value, { reason: "RETREAT" });
    const second = deploy(advanceTo(withdrawn, 2200), source, [3, 1]);
    assert.equal(second.value.get(second.state).skill.sp.value, 6);
    near(resolveSpeed(second.value.get(second.state)), p.attributes.attackSpeed);
    near(
        resolveSpeed(second.value.get(chargeAndRequest(second.state, second.value, 0))),
        p.attributes.attackSpeed + 10,
    );
});

test("S1 drones acquire distant stationary targets without the body, switch on movement and leave with the stance", () => {
    const host = setup(0);
    const first = target(
        host.state,
        [11, 5],
        { locomotion: walking },
        { locomotion: { mode: "WALK" } },
    );
    let state = chargeAndRequest(first.state, host.ref, 100);
    assert.equal(hits(state, first.ref).length, 2);
    const second = target(state, [10, 6]);
    state = step(
        update(second.state, first.ref, setTarget({ goal: [13, 5], nextPoint: [13, 5] })),
        [],
    );
    assert.equal(hits(state, second.ref).length, 2);
    for (const hit of hits(state, second.ref))
        near(hit.amount, resolveAttack(state, host.ref.get(state)) * 0.35);
    state = chargeAndRequest(state, host.ref, 100);
    assert.equal(projectiles.all(state).toArray().length, 0);
    near(resolveAttack(state, host.ref.get(state)), host.p.attributes.attack);
});

test("S2 splits independent drones in expanded range, retains distant locks and refills only lost slots", () => {
    const host = setup(1);
    const active = chargeAndActivate(host.state, host.ref, 100);
    const first = target(active.state, [5, 7]);
    const second = target(first.state, [6, 7]);
    let state = step(second.state, []);
    assert.equal(hits(state, first.ref).length, 2);
    assert.equal(hits(state, second.ref).length, 2);
    const third = target(state, [5, 3]);
    state = step(
        update(update(third.state, first.ref, appear([13, 5])), second.ref, disappear()),
        [],
    );
    assert.equal(hits(state, third.ref).length, 2);
    state = advanceUntil(state, (s) => hits(s, first.ref).length === 2, 50);
    for (const hit of hits(state, first.ref))
        near(hit.amount, resolveAttack(state, host.ref.get(state)) * 0.5);
    state = skills.finish(state, active.value);
    assert.equal(
        projectiles.all(state).some((p) => p.definition.id.includes("funnel_s2")),
        false,
    );
});

test("S2 fear is already possible on the first autonomous attacks before the body fires", () => {
    const host = setup(1);
    const enemy = traveller(host.state, [6, 5]);
    const state = chargeAndRequest(enemy.state, host.ref, 100);
    assert.equal(hits(state, enemy.ref).length, 4);
    assert.ok(isFeared(state, enemy.ref));
});

function wolves(state) {
    return projectiles
        .all(state)
        .filter(
            (p) => p.definition.id.includes("funnel_s3") && !p.definition.id.endsWith("_attach"),
        )
        .toArray();
}
function attached(state) {
    return projectiles
        .all(state)
        .filter((p) => p.definition.id.endsWith("_attach"))
        .toArray();
}

test("S3 disperses without targets, selects by wolf distance, orbits on loss and gains a late fourth wolf", () => {
    const host = setup(2);
    const start = host.p.leader.interval * 3 - 100;
    const active = chargeAndActivate(advanceTo(host.state, start), host.ref, 100);
    let state = advanceTo(active.state, start + 5);
    assert.equal(wolves(state).length, 3);
    const nearHost = target(state, [5, 4]);
    const nearWolf = target(nearHost.state, [8, 5]);
    state = advanceTo(nearWolf.state, start + 47);
    const east = wolves(state).find((p) => p.position[0] > 7);
    assert.equal(east.state.flight.target, nearWolf.ref);
    state = step(update(update(state, nearHost.ref, disappear()), nearWolf.ref, disappear()), []);
    const before = east.ref.get(state).position;
    state = advanceTo(state, start + 99);
    const after = east.ref.get(state).position;
    assert.ok(after[1] > before[1]);
    state = advanceTo(state, start + 102);
    assert.equal(wolves(state).length, 4);
    const prey = traveller(state, [11, 5]);
    state = advanceUntil(prey.state, (s) => isFeared(s, prey.ref), 180);
    assert.ok(attached(state).length > 0);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(wolves(state).length + attached(state).length, 0);
});

test("S3 converges on close targets after a turn and reacquires after the attached target leaves", () => {
    const host = setup(2);
    const active = chargeAndActivate(host.state, host.ref, 100);
    const enemy = target(advanceTo(active.state, 43), [7.12, 5.3], { vitality: vitality(100000) });
    let state = advanceUntil(enemy.state, (s) => attached(s).length === 3, 160);
    const next = target(remove(state, enemy.ref, { reason: "EXIT" }), [8, 6], {
        vitality: vitality(100000),
    });
    state = advanceUntil(
        next.state,
        (s) => attached(s).length === 3 && attached(s).every((p) => p.state.target === next.ref),
        140,
    );
    assert.equal(wolves(state).length, 3);
});

test("Overlapping wolves share one contact clock and slow while all attached attacks continue until skill end", () => {
    const host = setup(2);
    const prey = target(host.state, [11, 5], { vitality: vitality(1e6) });
    const active = chargeAndActivate(prey.state, host.ref, 100);
    let state = advanceUntil(active.state, (s) => attached(s).length === 3, 180);
    const attack = resolveAttack(state, host.ref.get(state));
    const other = target(
        state,
        [11, 5.5],
        { locomotion: walking },
        { locomotion: { mode: "WALK" } },
    );
    function speed(s) {
        const unit = other.ref.get(s);
        return attributes.resolve(unit.definition.locomotion.speed, unit.locomotion.speed, s, unit);
    }
    state = advanceUntil(other.state, (s) => hits(s, other.ref).length > 0, 4);
    near(speed(state), 0.5);
    assert.equal(hits(state, other.ref).length, 1);
    near(hits(state, other.ref)[0].amount, attack * 1.2);
    const first = state.tick;
    let attacks = 0;
    for (let i = 0; i < 39; i++) {
        state = step(state, []);
        attacks += hits(state, prey.ref).filter(
            (e) => Math.abs(e.amount - attack * 0.5) < 1e-7,
        ).length;
        assert.equal(hits(state, other.ref).length, state.tick === first + 30 ? 1 : 0);
    }
    assert.equal(attacks, 3);
    state = skills.finish(state, active.value);
    near(speed(state), 1);
    assert.equal(wolves(state).length + attached(state).length, 0);
});
