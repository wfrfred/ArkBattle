// Contract: [Lumen](../../../../../../../docs/content/operators/medic/therapist/lumen.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, advanceUntil, chargeAndRequest, near } from "../../../../helpers/scenario.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import {
    stun,
    isStunned,
    resolveResistance,
} from "../../../../../dist/core/effects/abnormal/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { ally, hp, injure, medic, nextHeal, x, y } from "./scenario.js";

function applyStun(state, target, ticks = 900, resistable = true) {
    return effects.install(state, target, stun, {
        source: null,
        scopes: [],
        enabled: true,
        durable: false,
        resistable,
        expiration: effects.duration(ticks),
    }).state;
}

const resistance = (state, target) => resolveResistance(state, target, stun).ordinary;
const active = (state, host) => host.get(state).skill.activation;

test("Wish selects the longer X3 resistance at exactly 75% before each heal", () => {
    const host = medic(1, x);
    const low = ally(host.state, [2, 2], 2501, "AIR");
    const high = ally(low.state, [2, 3], 2500, "AIR");
    let state = nextHeal(chargeAndRequest(high.state, host.ref, 8));
    const healed = state.tick;
    assert.ok(hp(state, low.ref) > 7500);
    near(resistance(state, low.ref), 0.5);
    state = advanceTo(state, healed + 151);
    assert.equal(resistance(state, low.ref), null);
    near(resistance(state, high.ref), 0.5);
    state = advanceTo(state, healed + 241);
    assert.equal(resistance(state, high.ref), null);
});

test("Emergency treatment sees a zero-duration resistable start and shares its initial Y3 cooldown across patients", () => {
    const host = medic(2, y);
    const patient = ally(host.state, [4, 2], 6000, "AIR");
    const other = ally(patient.state, [2, 2], 0, "AIR");
    let state = advanceTo(other.state, 239);
    state = applyStun(state, patient.ref, 0);
    near(hp(state, patient.ref), 4000);
    state = advanceTo(state, 241);
    state = applyStun(state, other.ref, 0);
    state = applyStun(state, patient.ref, 0, false);
    near(hp(state, patient.ref), 4000);
    state = applyStun(state, patient.ref, 0);
    near(hp(state, patient.ref), 4000 + host.attack);
    near(resistance(state, patient.ref), 0.5);
    state = injure(state, other.ref, 5000);
    state = applyStun(state, other.ref, 0);
    near(hp(state, other.ref), 5000);
    state = advanceTo(state, 482);
    state = update(state, patient.ref, setPosition([7, 2]));
    state = advanceTo(state, 483);
    state = applyStun(state, patient.ref, 0);
    state = applyStun(state, other.ref, 0);
    near(hp(state, other.ref), 5000 + host.attack);
});

test("Nested emergency treatments heal both patients before sharing one cooldown", () => {
    const host = medic(2, y);
    const first = ally(host.state, [4, 2], 6000, "AIR");
    const second = ally(first.state, [2, 2], 5000, "AIR");
    let state = update(
        advanceTo(second.state, 241),
        first.ref,
        setHook(targetApplied, {
            id: "stun-other-patient",
            priority: 0,
            invoke: (state) => ({ state: applyStun(state, second.ref, 0), value: undefined }),
        }),
    );
    state = applyStun(state, first.ref, 0);
    near(hp(state, first.ref), 4000 + host.attack);
    near(hp(state, second.ref), 5000 + host.attack);
    const cooldowns = effects
        .forHost(state, host.ref)
        .filter((effect) => effect.definition.id === "lumen/emergency-cooldown")
        .toArray();
    assert.equal(cooldowns.length, 1);
});

test("Rain stays at the original impact point and starts separate periodic healing for nearby air allies", () => {
    const host = medic(0);
    const ground = ally(host.state, [4, 2], 5000);
    const air = ally(ground.state, [5, 3], 8000, "AIR");
    let state = nextHeal(skills.modify(air.state, host.ref, 10, false).state);
    near(hp(state, ground.ref), 5000 + host.attack * 0.8);
    const impact = state.tick;
    state = update(state, ground.ref, setPosition([7, 2]));
    state = advanceTo(state, impact + 29);
    near(hp(state, air.ref), 2000);
    state = advanceTo(state, impact + 30);
    near(hp(state, air.ref), 2000 + host.attack * 0.55 * 0.8);
    near(resistance(state, air.ref), 0.5);
    near(hp(state, ground.ref), 5000 + host.attack * 0.8);
    state = advanceTo(state, impact + 180);
    near(hp(state, air.ref), 2000 + 5 * host.attack * 0.55 * 0.8);
});

test("Downpour clears partial charge without purifying, then purifies only the wounded selected at full-charge release", () => {
    const host = medic(1);
    const patient = ally(host.state, [2, 2], 8000, "AIR");
    const other = ally(patient.state, [3, 2], 0, "AIR");
    const full = ally(other.state, [2, 3], 0, "AIR");
    let state = applyStun(full.state, patient.ref);
    state = applyStun(state, other.ref);
    state = applyStun(state, full.ref);
    state = chargeAndRequest(state, host.ref, 19);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    state = nextHeal(state);
    assert.ok(isStunned(state, patient.ref));
    near(hp(state, patient.ref), 2000 + host.attack * 2.6);
    state = advanceUntil(state, (current) => active(current, host.ref) === null, 60);
    state = chargeAndRequest(state, host.ref, 26);
    state = injure(state, other.ref, 5000);
    const critical = ally(state, [1, 3], 9000, "AIR");
    const mild = ally(critical.state, [1, 1], 500, "AIR");
    state = applyStun(mild.state, mild.ref);
    state = nextHeal(state);
    assert.equal(isStunned(state, patient.ref), false);
    assert.equal(isStunned(state, other.ref), false);
    near(hp(state, other.ref), 5000 + host.attack * 2.6);
    near(hp(state, critical.ref), 1000 + host.attack * 2.6);
    near(hp(state, mild.ref), 9500);
    assert.ok(isStunned(state, mild.ref));
    assert.ok(isStunned(state, full.ref));
});

test("Lantern reserves special rounds for wounded resistable ground allies and shares one attack interval with ordinary heals", () => {
    const host = medic(2);
    const low = ally(host.state, [2, 2], 8000);
    const special = ally(low.state, [3, 3], 5000);
    const full = ally(special.state, [2, 3], 0);
    const air = ally(full.state, [3, 2], 9000, "AIR");
    let state = applyStun(air.state, special.ref);
    state = applyStun(state, full.ref);
    state = applyStun(state, air.ref);
    state = chargeAndRequest(state, host.ref, 50);
    state = nextHeal(state);
    const first = state.tick;
    near(hp(state, special.ref), 5000 + host.attack * 1.55 * 2 * 0.8);
    assert.equal(isStunned(state, special.ref), false);
    assert.equal(active(state, host.ref).duration.remaining, 7);
    state = nextHeal(state);
    assert.ok(state.tick - first > 50);
    near(hp(state, low.ref), 2000 + host.attack * 1.55);
    assert.equal(active(state, host.ref).duration.remaining, 7);
    assert.ok(isStunned(state, full.ref));
    assert.ok(isStunned(state, air.ref));
    state = skills.operate(state, skills.ref(active(state, host.ref)), "STOP").state;
    assert.equal(active(state, host.ref), null);
});

test("Lantern spends its last round on release and finishes only at action end", () => {
    const host = medic(2);
    const patient = ally(host.state, [3, 2], 8000);
    let state = chargeAndRequest(applyStun(patient.state, patient.ref), host.ref, 50);
    state = advanceUntil(state, (current) => active(current, host.ref) !== null, 15);
    const activation = skills.ref(active(state, host.ref));
    state = skills.consume(state, activation, 7).state;
    state = advanceUntil(state, (current) => activation.get(current)?.duration.remaining === 0, 25);
    near(hp(state, patient.ref), 2000);
    state = nextHeal(state);
    near(hp(state, patient.ref), 2000 + host.attack * 1.55 * 2);
    assert.ok(activation.get(state));
    state = advanceTo(state, state.tick + 40);
    assert.equal(active(state, host.ref), null);
});
