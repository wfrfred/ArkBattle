// Contract: [瑕光](../../../../../../../docs/content/operators/defender/guardian/blemishine.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as attack } from "../../../../../dist/content/common/actions/attack.js";
import { resolve } from "../../../../../dist/content/operators/defender/guardian/blemishine/parameters.js";
import * as blemishine from "../../../../../dist/content/operators/defender/guardian/blemishine/unit.js";
import { heal } from "../../../../../dist/content/operators/defender/guardian/healing.js";
import { resolve as gravelParameters } from "../../../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as gravel from "../../../../../dist/content/operators/specialist/executor/gravel/unit.js";
import { acquire, blocked } from "../../../../../dist/core/battle/blocking/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { isSleeping, sleep } from "../../../../../dist/core/effects/abnormal/index.js";
import { healFree, invincible } from "../../../../../dist/core/effects/protection/index.js";
import { allyUntargetableRestriction, invisible } from "../../../../../dist/core/effects/visibility.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { actionCapability } from "../../../../helpers/actions.js";
import { attribute } from "../../../../helpers/attribute.js";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndRequest, deployOperator, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { definition } from "../../../../helpers/skill.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_003_blemsh", level: 3 };
const config = (skillIndex, options = {}) => resolve({ ...profile, skillIndex, ...options }, tables);
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const sp = (state, ref) => ref.get(state).skill.sp.value;
const injure = (state, target, amount) => applyAdjustment(state, { source: null, killer: null, target, delta: -amount }).state;
const released = state => state.events.some(event => event.type === "ACTION_RELEASED");
const blockable = { volume: 1, restrictions: [] };

test("Sword and Shield gives one SP per normal healing release across the map and stops on retreat", () => {
    const host = deployOperator(blemishine, config(1), [1,1]);
    const ally = target(host.state, [6,1], { side: { value: "ALLY" } });
    const healer = target(ally.state, [7,1], {
        side: { value: "ALLY" },
        skill: { definition: definition({ sp: {
            initial: 0, cost: attribute(5, 1), maxCharges: 1, recovery: { type: "HIT", amount: 1 },
            recoverySpeed: attribute(0), recoveryMultiplier: attribute(1),
        } }) },
        action: actionCapability(attack({
            id: "normal-heal", normalAttack: true, applyWay: "NONE", hitType: null,
            period: { type: "FIXED", ticks: 15 },
            timing: { type: "FIXED", durationTicks: 15, triggers: [{type:"RELEASE",offsetTicks:5}] },
            select: (state, source) => ({ state, value: [source, ally.ref] }),
            output: (state, source, self) => heal(state, source, self, self.state.round.targets, 1),
        })),
    });
    let state = injure(injure(healer.state, healer.ref, 100), ally.ref, 100);
    state = advanceUntil(state, released, 10);
    assert.equal(state.events.filter(e => e.type === "HEAL").length, 2);
    assert.equal(sp(state, healer.ref), 1);
    state = advanceUntil(retreat(state, host.ref), released, 20);
    assert.equal(sp(state, healer.ref), 1);
});

test("GUA-Y grants Blemishine SP only for a targetable fellow Kazimierz deployment", () => {
    const p = config(0, { module: { id: "uniequip_002_blemsh", level: 3 } });
    const g = gravelParameters({ ...profile, level: 70, skillIndex: 0 }, tables);
    const knight = gravel.create(g);
    const restricted = {
        ...knight,
        targetable: {
            ...knight.targetable,
            restrictions: [{ id: "test/ally", group: null, value: allyUntargetableRestriction }],
        },
    };
    const state = battle([], {
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
        initialCards: [
            { definition: blemishine.createCard(p), unitDefinition: blemishine.create(p) },
            { definition: gravel.createCard(g), unitDefinition: restricted },
            { definition: gravel.createCard(g), unitDefinition: knight },
        ],
    });
    const [first, second, third] = cards.all(state, player(state));
    const host = deployUnit(state, { card: first.ref, tilePosition: [1,1], direction: "RIGHT", quote: null });
    assert.equal(sp(host.state, host.value), 0);
    const denied = deployUnit(host.state, { card: second.ref, tilePosition: [5,1], direction: "RIGHT", quote: null });
    assert.notEqual(denied.value, null);
    assert.equal(sp(denied.state, host.value), 0);
    const ally = deployUnit(denied.state, { card: third.ref, tilePosition: [6,1], direction: "RIGHT", quote: null });
    assert.equal(sp(ally.state, host.value), 3);
});

test("Mercy prefers a visible sleeper over a blocked enemy and respects invincibility gained after lock", () => {
    const host = deployOperator(blemishine, config(1), [2,1]);
    const awake = target(host.state, [2.2,1], { blockable });
    const hidden = target(awake.state, [3,1]);
    const asleep = target(hidden.state, [3,1]);
    let state = acquire(asleep.state, host.ref, awake.ref);
    for (const ref of [hidden.ref, asleep.ref]) state = install(state, ref, sleep, effectInitial).state;
    state = install(state, hidden.ref, invisible, effectInitial).state;
    state = advanceTo(state, 5);
    assert.deepEqual(blocked(state, host.ref), [awake.ref]);
    for (const protection of [invincible, invisible]) {
        const protectedState = install(state, asleep.ref, protection, effectInitial).state;
        assert.equal(hp(advanceUntil(protectedState, released, 20), asleep.ref), 10000);
    }
    state = advanceUntil(state, released, 20);
    near(10000 - hp(state, asleep.ref), resolveAttack(state, host.ref.get(state)) * 1.4);
    assert.equal(sp(state, host.ref), 1);
});

test("S1 requires an enemy, selects its self-heal on release and scales only physical damage against sleep", () => {
    const p = config(0, { module: moduleX, potential: 5 });
    const host = deployOperator(blemishine, p, [2,1]);
    let state = skills.modify(host.state, host.ref, 4, false).state;
    state = advanceTo(injure(state, host.ref, 100), 5);
    assert.equal(sp(state, host.ref), 4);
    state = applyAdjustment(state, { source: null, killer: null, target: host.ref, delta: 100 }).state;
    const enemy = target(state, [3,1]);
    state = advanceTo(install(enemy.state, enemy.ref, sleep, effectInitial).state, 9);
    const noWound = advanceUntil(state, released, 20);
    assert.equal(sp(noWound, host.ref), 0);
    assert.equal(noWound.events.some(e => e.type === "HEAL"), false);
    state = injure(state, host.ref, 1200);
    const before = hp(state, host.ref);
    state = advanceUntil(state, released, 20);
    near(hp(state, host.ref) - before, p.attributes.attack * 1.5);
    near(10000 - hp(state, enemy.ref), p.attributes.attack * 2.6 * 1.64);
    assert.equal(sp(state, host.ref), 0);
});

test("GUA-X samples the deployment tile after the delay and leaves an independent sleep", () => {
    const host = deployOperator(blemishine, config(1, { module: moduleX }), [2,1]);
    const enemy = target(host.state, [2,1]);
    let state = advanceTo(enemy.state, 2);
    assert.equal(isSleeping(state, enemy.ref), false);
    state = advanceTo(state, 3);
    assert.ok(isSleeping(state, enemy.ref));
    state = retreat(state, host.ref);
    assert.ok(isSleeping(advanceTo(state, 242), enemy.ref));
    assert.equal(isSleeping(advanceTo(state, 243), enemy.ref), false);
});

test("S2 sleeps ground enemies and only those flyers already blocked by Blemishine", () => {
    const host = deployOperator(blemishine, config(1), [2,1]);
    const air = target(host.state, [2.3,1], { layer: { type: "AIR" }, blockable });
    const flying = target(air.state, [2,1], { layer: { type: "AIR" } });
    const ground = target(flying.state, [2,1]);
    let state = update(ground.state, host.ref, blocker.setRule(blocker.air));
    state = chargeAndRequest(acquire(state, host.ref, air.ref), host.ref, 12);
    state = advanceTo(state, 15);
    assert.deepEqual(blocked(state, host.ref), [air.ref]);
    assert.equal(isSleeping(state, ground.ref), false);
    state = advanceTo(state, 16);
    assert.ok(isSleeping(state, ground.ref));
    assert.ok(isSleeping(state, air.ref));
    assert.equal(isSleeping(state, flying.ref), false);
});

test("S2 extends sleep priority within blocking radius without extending ordinary melee range", () => {
    const host = deployOperator(blemishine, config(1), [2,1]);
    const back = target(chargeAndRequest(host.state, host.ref, 12), [1.33,1]);
    let state = advanceTo(back.state, 48);
    assert.equal(hp(state, back.ref), 10000);
    const front = target(state, [3,1]);
    state = install(front.state, front.ref, sleep, effectInitial).state;
    state = install(state, back.ref, sleep, effectInitial).state;
    state = advanceUntil(state, released, 22);
    assert.ok(hp(state, back.ref) < 10000);
    assert.equal(hp(state, front.ref), 10000);
});

test("S2 regenerates a heal-free low-HP ally without the GUA-X healing bonus, then clears", () => {
    const host = deployOperator(blemishine, config(1, { module: moduleX }), [2,1]);
    const ally = target(host.state, [1,1], { side: { value: "ALLY" } });
    let state = install(injure(ally.state, ally.ref, 8000), ally.ref, healFree, effectInitial).state;
    state = advanceTo(chargeAndRequest(state, host.ref, 12), 32);
    const attack = resolveAttack(state, host.ref.get(state));
    near(resolveRecoverySpeed(state, ally.ref.get(state)), attack * 0.2);
    const before = hp(state, ally.ref);
    state = advanceTo(state, 62);
    near(hp(state, ally.ref) - before, attack * 0.2);
    state = update(state, host.ref, setAttackContribution({
        id: "test/boost", group: null, value: [modifier({ addition: 100 })],
    }));
    state = advanceTo(state, 89);
    near(resolveRecoverySpeed(state, ally.ref.get(state)), attack * 0.2);
    state = advanceTo(state, 91);
    near(resolveRecoverySpeed(state, ally.ref.get(state)), resolveAttack(state, host.ref.get(state)) * 0.2);
    state = advanceTo(state, 331);
    near(resolveRecoverySpeed(state, ally.ref.get(state)), 0);
});

test("S3 needs damage output, leads with unscaled Arts and shares one non-self heal across both hits", () => {
    const host = deployOperator(blemishine, config(2), [2,1]);
    const ally = target(host.state, [1,1], { side: { value: "ALLY" } });
    let state = injure(ally.state, host.ref, hp(ally.state, host.ref) - 1);
    state = advanceTo(chargeAndRequest(injure(state, ally.ref, 5000), host.ref, 10), 40);
    assert.equal(hp(state, ally.ref), 5000);
    const enemy = target(state, [3,1]);
    state = advanceUntil(install(enemy.state, enemy.ref, sleep, effectInitial).state, released, 22);
    const damage = state.events.filter(e => e.type === "DAMAGE");
    const attack = resolveAttack(state, host.ref.get(state));
    assert.deepEqual(damage.map(e => e.damageType), ["ARTS", "PHYSICAL"]);
    near(damage[0].amount, attack);
    near(damage[1].amount, attack * 1.4);
    near(hp(state, ally.ref), 5000 + attack);
    assert.equal(hp(state, host.ref), 1);
});
