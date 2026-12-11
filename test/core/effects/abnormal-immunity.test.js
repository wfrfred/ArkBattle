// Contract: [effect](../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute, elemental as defineElemental, vitality } from "../../helpers/attribute.js";
import { actionCapability } from "../../helpers/actions.js";
import { effectInitial } from "../../helpers/effect.js";
import { damage, parameters } from "../../helpers/vitality.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as route from "../../../dist/core/unit/capability/route/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as elemental from "../../../dist/core/unit/capability/elemental/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import { allowsRestrictions } from "../../../dist/core/unit/capability/targetable/capability.js";
import { setSpeedContribution } from "../../../dist/core/unit/capability/locomotion/index.js";
import { resolve as resolveAttribute } from "../../../dist/core/unit/attribute.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import {
    invisible, camouflage, invisibleAnti, allyUntargetable, allyUntargetableImmunity,
    allyUntargetableRestriction, isAllyUntargetable,
} from "../../../dist/core/effects/visibility.js";
import { invincible, isInvincible } from "../../../dist/core/effects/protection/index.js";
import {
    bind, bindImmunity, bindAnti, isBound, sluggish, sluggishImmunity, isSluggish, disarm, disarmImmunity, disarmAnti,
    sleep, sleepImmunity, isSleeping,
    teleportImmunity, isTeleportImmune,
    stun, isStunned, UNABLE_TO_ACT_ID, unableToActImmunity, unableToActAnti,
    createFear, fearImmunity, fearAnti, isFeared, createAttract, attractImmunity, attractAnti, isAttracted,
    paralysisMechanism, paralysisImmunity, paralysisAnti, palsying, palsyingImmunity, palsyingAnti, isPalsying, resistance,
} from "../../../dist/core/effects/abnormal/index.js";

function fixture() {
    const state = battle([1, 4].map(x => ({
        hooks: Hooks.empty(), position: [x, 0],
        definition: {
            id: "traveller", hooks: Hooks.empty(),
            side: { value: x === 1 ? "ENEMY" : "ALLY" },
            vitality: vitality(10000),
            elemental: defineElemental(enemyBursts),
            layer: { type: "GROUND" },
            targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
            blockable: { volume: 1, restrictions: [] },
            route: { alwaysCheckCurrentPoint: true },
            locomotion: {
                speed: attribute(1), halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
            },
        },
        initial: {
            locomotion: { mode: "WALK" },
            route: { plan: {
                startPosition: [x, 0], destination: { type: "MOVE", position: [7, 0] },
                checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 10, timer: null }],
            }, offset: [0, 0] },
        },
    })), { rows: 1 });
    return { state, host: units.ref(get(state, 0)), other: units.ref(get(state, 1)) };
}

const timed = ticks => ({
    ...effectInitial,
    expiration: { type: "DURATION", duration: ticks, remaining: ticks, rate: [] },
});
const fear = createFear(() => false);
const attract = createAttract([0, 0]);

test("bind Immune and Anti apply distinct permissions throughout the provider lifecycle", () => {
    const { state, host, other } = fixture();
    const unaffected = effects.install(state, host, sluggish, effectInitial);
    const existing = effects.install(unaffected.state, host, bind, timed(5));
    const remote = effects.install(existing.state, other, bind, effectInitial);
    const immune = effects.install(remote.state, host, bindImmunity, effectInitial);
    assert.equal(existing.value.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(existing.value.get(immune.state).enabled, true);
    assert.equal(unaffected.value.get(immune.state).lifecycle, "ACTIVE");
    assert.equal(isBound(immune.state, host), false);
    assert.equal(isBound(immune.state, other), true);

    const suppressed = effects.install(immune.state, host, bind, timed(5));
    assert.equal(suppressed.value.get(suppressed.state).lifecycle, "INACTIVE");
    const tick = effects.advance({ ...suppressed.state, tick: 1 });
    assert.equal(existing.value.get(tick).expiration.remaining, 4);
    const second = effects.install(tick, host, bindImmunity, effectInitial);
    let current = effects.setEnabled(second.state, immune.value, false);
    assert.equal(isBound(current, host), false);
    current = effects.remove(current, second.value);
    assert.equal(existing.value.get(current).lifecycle, "ACTIVE");
    assert.equal(suppressed.value.get(current).lifecycle, "ACTIVE");
    assert.equal(isBound(current, host), true);
    current = effects.setEnabled(current, immune.value, true);

    const blocked = effects.install(current, host, bindAnti, effectInitial);
    assert.equal(existing.value.get(blocked.state), undefined);
    assert.equal(suppressed.value.get(blocked.state), undefined);
    assert.equal(effects.install(blocked.state, host, bind, timed(5)).value, null);
    assert.equal(unaffected.value.get(blocked.state).lifecycle, "ACTIVE");
    assert.equal(remote.value.get(blocked.state).lifecycle, "ACTIVE");

    current = effects.setEnabled(blocked.state, blocked.value, false);
    const accepted = effects.install(current, host, bind, timed(5));
    assert.equal(accepted.value.get(accepted.state).lifecycle, "INACTIVE");
    current = effects.setEnabled(accepted.state, blocked.value, true);
    assert.equal(accepted.value.get(current), undefined);
    current = effects.remove(current, blocked.value);
    current = effects.remove(current, immune.value);
    const restored = effects.install(current, host, bind, timed(5));
    assert.equal(restored.value.get(restored.state).lifecycle, "ACTIVE");
    assert.equal(isBound(restored.state, host), true);
});

test("ordinary disarm immunity suppresses without purging, while Anti clears and rejects disarm", () => {
    const { state, host } = fixture();
    const existing = effects.install(state, host, disarm, timed(5));
    const immune = effects.install(existing.state, host, disarmImmunity, effectInitial);
    assert.equal(existing.value.get(immune.state).lifecycle, "INACTIVE");
    const suppressed = effects.install(immune.state, host, disarm, timed(5));
    assert.equal(suppressed.value.get(suppressed.state).lifecycle, "INACTIVE");

    let current = effects.advance({ ...suppressed.state, tick: 1 });
    assert.equal(existing.value.get(current).expiration.remaining, 4);
    current = effects.remove(current, immune.value);
    assert.equal(existing.value.get(current).lifecycle, "ACTIVE");
    const anti = effects.install(current, host, disarmAnti, effectInitial);
    assert.equal(existing.value.get(anti.state), undefined);
    assert.equal(suppressed.value.get(anti.state), undefined);
    assert.equal(effects.install(anti.state, host, disarm, effectInitial).value, null);
    current = effects.remove(anti.state, anti.value);
    assert.ok(effects.install(current, host, disarm, effectInitial).value);
});

test("raw invisible Anti clears and rejects invisibility without purging camouflage", () => {
    const { state, host } = fixture();
    const hidden = effects.install(state, host, invisible, effectInitial);
    const camouflaged = effects.install(hidden.state, host, camouflage, effectInitial);
    const anti = effects.install(camouflaged.state, host, invisibleAnti, effectInitial);
    assert.equal(hidden.value.get(anti.state), undefined);
    assert.equal(camouflaged.value.get(anti.state).lifecycle, "ACTIVE");
    assert.equal(effects.install(anti.state, host, invisible, effectInitial).value, null);
    assert.ok(effects.install(anti.state, host, camouflage, effectInitial).value);
    const ended = effects.remove(anti.state, anti.value);
    assert.ok(effects.install(ended, host, invisible, effectInitial).value);
});

test("teleport immunity follows the effective provider on its own host", () => {
    const { state, host, other } = fixture();
    const immune = effects.install(state, host, teleportImmunity, effectInitial);
    assert.equal(isTeleportImmune(immune.state, host), true);
    assert.equal(isTeleportImmune(immune.state, other), false);
    assert.equal(isTeleportImmune(effects.remove(immune.state, immune.value), host), false);
});

test("unable-to-act immunity suppresses its component and Anti clears its root", () => {
    const { state, host } = fixture();
    const ordinary = effects.install(state, host, stun, effectInitial);
    const input = effects.composeEffect(
        { id: "test/compound-control", group: null, initialize: () => ({}) },
        [{ id: UNABLE_TO_ACT_ID, group: null, initialize: () => ({}) }, bind],
    );
    const combined = effects.install(ordinary.state, host, input, effectInitial);
    const component = effects.componentsOf(combined.state, combined.value)
        .find(effect => effect.definition.id === UNABLE_TO_ACT_ID).ref;

    const immune = effects.install(combined.state, host, unableToActImmunity, effectInitial);
    assert.equal(component.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(isBound(immune.state, host), true);
    assert.equal(isStunned(immune.state, host), true);

    const anti = effects.install(immune.state, host, unableToActAnti, effectInitial);
    assert.equal(combined.value.get(anti.state), undefined);
    assert.equal(isBound(anti.state, host), false);
    assert.equal(isStunned(anti.state, host), true);
    assert.equal(effects.install(anti.state, host, input, effectInitial).value, null);
});

test("ally untargetable permits exact selection bypass and immunity", () => {
    const { state, host, other } = fixture();
    const hidden = effects.install(state, host, invisible, effectInitial);
    const isolated = effects.install(hidden.state, host, allyUntargetable, effectInitial);
    const selected = (current, source, ignore) =>
        allowsRestrictions(current, source.get(current), ignore)(host.get(current));
    assert.equal(isAllyUntargetable(isolated.state, host), true);
    assert.equal(selected(isolated.state, host), false);
    assert.equal(selected(isolated.state, host, restriction => restriction === allyUntargetableRestriction), true);
    assert.equal(selected(isolated.state, other), false);

    const immune = effects.install(isolated.state, host, allyUntargetableImmunity, effectInitial);
    assert.equal(isAllyUntargetable(immune.state, host), false);
    assert.equal(selected(immune.state, host), true);
    assert.equal(selected(immune.state, other), false);
    assert.equal(isAllyUntargetable(effects.remove(immune.state, immune.value), host), true);
});

test("induced-movement interventions cover different factory instances; fear Anti clears its composite root but preserves attraction", () => {
    const { state, host } = fixture();
    const main = route.ref(host.get(state).route.main);
    const combined = effects.composeEffect({
        id: "combined", group: null, initialize: () => ({}),
    }, [fear, bind]);
    const attracted = effects.install(state, host, attract, effectInitial);
    const rooted = effects.install(attracted.state, host, combined, timed(10));
    const [fearPart, bindPart] = effects.componentsOf(rooted.state, rooted.value).toArray().map(effects.ref);
    const anotherFear = createFear(() => true);
    const second = effects.install(rooted.state, host, anotherFear, timed(10));
    let current = second.state;
    assert.equal(host.get(current).route.overrides.length, 2);
    assert.equal(isFeared(current, host), true);
    assert.equal(isAttracted(current, host), true);
    assert.notEqual(route.activeContext(host.get(current)).ref, attracted.value.get(current).state.context);

    const rng = current.execution.rngState;
    const immune = effects.install(current, host, fearImmunity, effectInitial);
    current = immune.state;
    assert.equal(fearPart.get(current).lifecycle, "INACTIVE");
    assert.equal(isFeared(current, host), false);
    assert.equal(second.value.get(current).lifecycle, "INACTIVE");
    assert.equal(rooted.value.get(current).lifecycle, "ACTIVE");
    assert.equal(bindPart.get(current).lifecycle, "ACTIVE");
    assert.deepEqual(route.movementTarget(current, host).goal, [0, 0]);
    assert.equal(host.get(current).route.overrides.length, 1);
    assert.equal(current.execution.rngState, rng);

    const anti = effects.install(current, host, fearAnti, effectInitial);
    current = anti.state;
    assert.equal(rooted.value.get(current), undefined);
    assert.equal(bindPart.get(current), undefined);
    assert.equal(second.value.get(current), undefined);
    assert.equal(effects.install(current, host, combined, timed(10)).value, null);
    assert.equal(effects.install(current, host, createFear(() => false), timed(10)).value, null);
    assert.deepEqual(route.movementTarget(current, host).goal, [0, 0]);

    const attractImmune = effects.install(current, host, attractImmunity, effectInitial);
    const additional = effects.install(attractImmune.state, host, createAttract([3, 0]), timed(10));
    current = additional.state;
    assert.equal(isAttracted(current, host), false);
    assert.equal(host.get(current).route.overrides.length, 0);
    assert.equal(route.activeContext(host.get(current)).ref, main);
    current = effects.remove(current, attractImmune.value);
    assert.equal(isAttracted(current, host), true);
    assert.deepEqual(route.movementTarget(current, host).goal, [3, 0]);
    current = effects.install(current, host, attractAnti, effectInitial).state;
    assert.equal(attracted.value.get(current), undefined);
    assert.equal(additional.value.get(current), undefined);
    assert.equal(effects.install(current, host, createAttract([2, 0]), timed(5)).value, null);
    assert.equal(host.get(current).route.overrides.length, 0);
    assert.equal(route.activeContext(host.get(current)).ref, main);
    current = effects.remove(current, anti.value);
    assert.notEqual(effects.install(current, host, anotherFear, timed(5)).value, null);
});

test("sluggish immunity wins the effect group while suppressed slows keep their lifetimes", () => {
    const { state, host } = fixture();
    const speed = current => {
        const self = host.get(current);
        return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, current, self);
    };
    let current = units.update(state, host, setSpeedContribution({
        id: "independent-slow", group: null, value: [modifier({ finalScaler: 0.5 })],
    }));
    const slow = effects.install(current, host, sluggish, timed(2));
    assert.equal(speed(slow.state), 0.1);
    assert.equal(isSluggish(slow.state, host), true);
    const immune = effects.install(slow.state, host, sluggishImmunity, effectInitial);
    assert.equal(slow.value.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(isSluggish(immune.state, host), false);
    assert.equal(speed(immune.state), 0.5);
    const second = effects.install(immune.state, host, sluggish, timed(4));
    assert.equal(second.value.get(second.state).lifecycle, "INACTIVE");
    assert.equal(speed(second.state), 0.5);
    current = effects.advance({ ...second.state, tick: 1 });
    current = effects.advance({ ...current, tick: 2 });
    assert.equal(slow.value.get(current), undefined);
    assert.equal(second.value.get(current).expiration.remaining, 2);
    current = effects.remove(current, immune.value);
    assert.equal(second.value.get(current).lifecycle, "ACTIVE");
    assert.equal(isSluggish(current, host), true);
    assert.equal(speed(current), 0.1);
});

test("sleep combo immunity withdraws the complete sleep mechanism, not unrelated control or independent invincibility", () => {
    const { state, host, other } = fixture();
    function permissions(current) {
        const hp = damage(current, { attackHit: null, source: other, target: host, parameters: parameters(1, "TRUE") });
        const request = { source: other, target: host, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE", parameters: { type: "NEURAL", power: 1 } };
        const ep = epDamage.applyDamage(request, epDamage.calculateDamage(current, request, null), null);
        return [
            allowsRestrictions(current, other.get(current))(host.get(current)),
            hp.value.type,
            ep.value.type,
        ];
    }
    const combined = effects.composeEffect({
        id: "bound-sleeper", group: null, initialize: () => ({}),
    }, [sleep, bind]);
    const sleeper = effects.install(state, host, combined, timed(5));
    const [sleepPart, bindPart] = effects.componentsOf(sleeper.state, sleeper.value).toArray().map(effects.ref);
    assert.equal(isSleeping(sleeper.state, host), true);
    assert.equal(isInvincible(sleeper.state, host), true);
    assert.deepEqual(permissions(sleeper.state), [false, "REJECTED", "REJECTED"]);
    const immune = effects.install(sleeper.state, host, sleepImmunity, effectInitial);
    assert.equal(isSleeping(immune.state, host), false);
    assert.equal(isInvincible(immune.state, host), false);
    assert.deepEqual(permissions(immune.state), [true, "APPLIED", "APPLIED"]);
    assert.equal(sleepPart.get(immune.state).lifecycle, "INACTIVE");
    assert.equal(bindPart.get(immune.state).lifecycle, "ACTIVE");
    assert.equal(sleeper.value.get(immune.state).lifecycle, "ACTIVE");
    const second = effects.install(immune.state, host, sleep, timed(2));
    assert.equal(second.value.get(second.state).lifecycle, "INACTIVE");
    const shield = effects.install(second.state, host, invincible, effectInitial);
    assert.equal(isInvincible(shield.state, host), true);
    assert.equal(isSleeping(shield.state, host), false);
    let current = effects.advance({ ...shield.state, tick: 1 });
    current = effects.advance({ ...current, tick: 2 });
    assert.equal(second.value.get(current), undefined);
    current = effects.remove(current, immune.value);
    assert.equal(isSleeping(current, host), true);
    assert.equal(sleepPart.get(current).lifecycle, "ACTIVE");
    assert.equal(sleeper.value.get(current).expiration.remaining, 3);
    current = effects.remove(current, shield.value);
    assert.equal(isInvincible(current, host), true);
    assert.deepEqual(permissions(current), [false, "REJECTED", "REJECTED"]);
});

const action = {
    id: "attack", normalAttack: false, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
    initialize: state => ({ state, value: {} }),
    prepare: state => ({ state, value: {} }),
    onTick: state => state,
};

function paralysisFixture() {
    const state = battle([{
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
        definition: {
            id: "receiver", hooks: Hooks.empty(),
            action: actionCapability(action), vitality: vitality(100000),
            elemental: defineElemental(enemyBursts),
        },
    }]);
    return { state, host: units.ref(get(state, 0)) };
}

function neuralBurst(state, host) {
    const request = {
        source: null, target: host, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "NEURAL", power: 1000 },
    };
    return epDamage.applyDamage(request, epDamage.calculateDamage(state, request, null), null).state;
}

const find = (state, host, id) => effects.forHost(state, host).find(effect => effect.definition.id === id);
const layers = (state, host) => {
    const raw = find(state, host, paralysisMechanism.id);
    return raw === undefined ? 0 : 3 - raw.state.used;
};
const start = (state, host) => actions.start(state, actions.ref(host.get(state).action.actions.get(action)));

function advance(state, host, tick) {
    while (state.tick < tick) {
        state = effects.advance({ ...state, tick: state.tick + 1 });
        state = elemental.advance(state, host);
    }
    return state;
}

test("PALSY Immune blocks charge use and replenishment without stopping natural decay or independent PALSYING", () => {
    const { state, host } = paralysisFixture();
    let current = neuralBurst(effects.install(state, host, resistance(0), effectInitial).state, host);
    const first = start(current, host);
    const interrupted = actions.dispatchBeforeRelease(first.state, first.value);
    assert.equal(interrupted.value.type, "INTERRUPT");
    assert.equal(layers(interrupted.state, host), 2);
    const tremor = effects.ref(find(interrupted.state, host, palsying.id));
    const immune = effects.install(interrupted.state, host, paralysisImmunity, effectInitial);
    assert.equal(tremor.get(immune.state).lifecycle, "ACTIVE");
    current = advance(immune.state, host, 15);
    const second = start(current, host);
    const permitted = actions.dispatchBeforeRelease(second.state, second.value);
    assert.equal(permitted.value.type, "CONTINUE");
    assert.equal(layers(permitted.state, host), 2);
    assert.equal(second.value.get(permitted.state).lifecycle, "ACTIVE");
    current = advance(actions.finish(permitted.state, second.value), host, 300);
    assert.equal(layers(current, host), 1);
    const raw = effects.ref(find(current, host, paralysisMechanism.id));
    const hp = host.get(current).vitality.health.hp;
    current = neuralBurst(current, host);
    assert.equal(layers(current, host), 1);
    assert.equal(effects.ref(find(current, host, paralysisMechanism.id)), raw);
    assert.equal(host.get(current).vitality.health.hp, hp - 6000);
    current = effects.remove(current, immune.value);
    const third = start(current, host);
    const restored = actions.dispatchBeforeRelease(third.state, third.value);
    assert.equal(restored.value.type, "INTERRUPT");
    assert.equal(layers(restored.state, host), 0);
    current = effects.install(restored.state, host, paralysisImmunity, effectInitial).state;
    current = advance(current, host, 600);
    assert.equal(layers(neuralBurst(current, host), host), 0);
});

test("PALSY Anti clears raw charges but not a previously emitted tremor and admits later charges only after it ends", () => {
    const { state, host } = paralysisFixture();
    const execution = start(neuralBurst(state, host), host);
    const first = actions.dispatchBeforeRelease(execution.state, execution.value);
    const tremor = effects.ref(find(first.state, host, palsying.id));
    const anti = effects.install(first.state, host, paralysisAnti, effectInitial);
    assert.equal(layers(anti.state, host), 0);
    assert.equal(tremor.get(anti.state).lifecycle, "ACTIVE");
    let current = advance(anti.state, host, 300);
    const hp = host.get(current).vitality.health.hp;
    current = neuralBurst(current, host);
    assert.equal(layers(current, host), 0);
    assert.equal(host.get(current).vitality.health.hp, hp - 6000);
    current = advance(effects.remove(current, anti.value), host, 600);
    assert.equal(layers(neuralBurst(current, host), host), 3);
});

test("PALSYING Immune and Anti prevent effective tremor interruption without preserving the consumed charge", () => {
    for (const provider of [palsyingImmunity, palsyingAnti]) {
        const { state, host } = paralysisFixture();
        const triggered = neuralBurst(state, host);
        const protectedHost = effects.install(triggered, host, provider, effectInitial);
        const execution = start(protectedHost.state, host);
        const released = actions.dispatchBeforeRelease(execution.state, execution.value);
        assert.equal(released.value.type, "CONTINUE");
        assert.equal(isPalsying(released.state, host), false);
        assert.equal(layers(released.state, host), 2);
        assert.equal(execution.value.get(released.state).lifecycle, "ACTIVE");
        const tremor = find(released.state, host, palsying.id);
        if (provider === palsyingImmunity) {
            assert.equal(tremor.lifecycle, "INACTIVE");
            const restored = effects.remove(released.state, protectedHost.value);
            assert.equal(effects.ref(tremor).get(restored).lifecycle, "ACTIVE");
            assert.equal(isPalsying(restored, host), true);
            assert.equal(execution.value.get(restored), undefined);
        } else {
            assert.equal(tremor, undefined);
        }
    }
});
