// Contract: [忍冬](../../../../../../../docs/content/operators/vanguard/pioneer/vulpisfoglia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/parameters.js";
import { create, createCard } from "../../../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/unit.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as offense from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/battle/deployment/dp/index.js";
import { isSluggish, isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { update, remove, setHook } from "../../../../../dist/core/unit/index.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { vitality, attribute } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const concealed = (state, ref) => effects.forHost(state, ref).some(e => e.definition === camouflage && e.lifecycle === "ACTIVE");
const release = (state, ref) => state.events.some(e => e.type === "ACTION_RELEASED" && e.execution.host === ref);
const output = (state, source, victim) => {
    const request = damage.createRequest({
        source, target: victim, applyWay: "MELEE", attackHit: null,
        parameters: { type: "PHYSICAL", attack: { power: 100 } },
    });
    return damage.deal(state, request).state;
};

test("T1 keeps separate source and enemy windows, clears unfinished timers but retains completed marks until departure", () => {
    const p = resolve({ ...profile, module: { id: "uniequip_002_vulpis", level: 3 } }, tables);
    const source = placeOperator(battle(), create(p), [1, 1]);
    const other = placeOperator(source.state, create(p), [1, 2]);
    const a = target(other.state, [6, 1]);
    const b = target(a.state, [6, 2]);
    const bonus = p.attributes.attack * p.pursuit.scale;
    const hit = (state, from, to, extra) => {
        const before = hp(state, to);
        const after = output(state, from, to);
        near(before - hp(after, to), 100 + extra);
        return after;
    };

    let state = hit(b.state, source.ref, a.ref, bonus);
    state = hit(state, other.ref, a.ref, bonus);
    state = hit(state, source.ref, b.ref, bonus);
    state = advanceTo(state, p.pursuit.windowTicks / 2);
    state = hit(state, source.ref, a.ref, bonus);
    state = effects.clear(state, b.ref);
    state = advanceTo(state, p.pursuit.windowTicks + 1);
    state = effects.clear(state, a.ref);
    state = hit(state, source.ref, a.ref, 0);
    state = hit(state, source.ref, b.ref, bonus);

    state = retreat(state, source.ref);
    assert.equal(effects.forHost(state, a.ref).some(e => e.source === source.ref), false);
    const returned = placeOperator(state, create(p), [1, 1]);
    state = hit(returned.state, returned.ref, a.ref, bonus);
    hit(state, other.ref, a.ref, 0);
});

test("S1 makes ordinary and extra Arts output in each charged round, sharing a single miss sample but still granting DP", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const victim = target(source.state, [3, 1]);
    let state = update(victim.state, source.ref, setHook(damage.sourceFormula, {
        id: "test/source-formula", priority: 0,
        invoke: (battle, _context, value) => ({
            state: battle, value: { ...value, attack: { ...value.attack, power: value.attack.power * 1.2 } },
        }),
    }));
    state = skills.modify(state, source.ref, p.skill.sp.cost.default * 2, false).state;
    state = advanceUntil(state, current => account(current).dp.balance === p.skill.dp, 10);
    near(hp(state, victim.ref), 10000);
    state = advanceUntil(state, current => release(current, source.ref), 50);
    near(10000 - hp(state, victim.ref), 1.2 * p.attributes.attack * (1 + p.skill.damageScale + 2 * p.pursuit.scale));
    assert.deepEqual(state.events.filter(e => e.type === "DAMAGE").map(e => e.damageType), ["ARTS", "ARTS", "ARTS", "PHYSICAL"]);

    state = update(state, source.ref, offense.setHitRateContribution("PHYSICAL", {
        id: "test/miss", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    const seed = state.execution.rngState;
    const before = hp(state, victim.ref);
    state = advanceUntil(state, current => release(current, source.ref), 60);
    near(hp(state, victim.ref), before);
    assert.equal(state.execution.rngState, next(seed).state);
    assert.equal(account(state).dp.balance, p.skill.dp * 2);
});

test("T2 increases natural DP recovery while deployed and heals continuously only after four seconds without damage", () => {
    const p = resolve(profile, tables);
    const source = placeOperator(battle([], {
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, recoveryInterval: 30 } },
    }), create(p), [1, 1]);
    const hurt = current => {
        const request = damage.createRequest({
            source: null, target: source.ref, applyWay: "NONE", attackHit: null,
            parameters: { type: "ARTS", attack: { power: 100 } },
        });
        return damage.deal(current, request).state;
    };
    let state = hurt(source.state);
    const baseline = hp(state, source.ref);
    near(resolveRecoverySpeed(account(state).dp), p.buildup.dpScale / 30);
    state = advanceTo(state, 135);
    near(hp(state, source.ref), baseline + p.attributes.maxHp * p.buildup.recoveryRatio * 0.5, p.attributes.maxHp * p.buildup.recoveryRatio / 30 + 1e-7);
    state = hurt(state);
    const damaged = hp(state, source.ref);
    state = advanceTo(state, 255);
    near(hp(state, source.ref), damaged);
    state = advanceTo(state, 270);
    assert.ok(hp(state, source.ref) > damaged);
    state = retreat(state, source.ref);
    near(resolveRecoverySpeed(account(state).dp), 1 / 30);
});

test("S2 can spend a charge without a target and only stuns targets already Sluggish before this release", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const cast = state => chargeAndRequest(state, source.ref, p.skill.sp.cost.default);
    const finish = state => advanceUntil(state, current => source.ref.get(current).skill.activation === null &&
        !actions.hasExecution(current, source.ref, null), 50);
    let state = finish(cast(source.state));
    assert.equal(account(state).dp.balance, p.skill.dp);

    const victim = target(state, [4, 1]);
    state = advanceUntil(cast(victim.state), current => isSluggish(current, victim.ref), 20);
    assert.equal(isStunned(state, victim.ref), false);
    state = finish(state);
    state = advanceUntil(cast(state), current => isStunned(current, victim.ref), 25);
    assert.equal(isSluggish(state, victim.ref), true);
});

test("S3 selects by blocking capacity, samples speed on attack start, and lets its last started attack finish across expiry", () => {
    const p = resolve({ ...profile, skillIndex: 2 }, tables);
    const source = placeOperator(battle(), create(p), [2, 1]);
    const first = target(source.state, [2.1, 1], { blockable: { volume: 1, restrictions: [] }, vitality: vitality(1) });
    const second = target(first.state, [3, 1]);
    const third = target(second.state, [3.1, 1], {
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(-1, -2, 2), restrictions: [] },
    });
    let state = blocking.acquire(third.state, source.ref, first.ref);
    state = chargeAndRequest(state, source.ref, p.skill.sp.cost.default);
    state = advanceUntil(state, current => release(current, source.ref), 30);
    assert.equal(first.ref.get(state), undefined);
    assert.ok(hp(state, second.ref) < 10000);
    near(hp(state, third.ref), 10000);
    assert.equal(account(state).dp.balance, p.skill.dp);
    const speed = actions.resolveSpeed(source.ref.get(state));
    state = advanceTo(state, state.tick + 1);
    near(actions.resolveSpeed(source.ref.get(state)), speed);
    state = advanceUntil(state, current => actions.resolveSpeed(source.ref.get(current)) < speed, 30);
    state = remove(state, second.ref, { reason: "SCRIPT" });
    state = remove(state, third.ref, { reason: "SCRIPT" });

    const end = source.ref.get(state).skill.activation.duration.endsAtTick;
    state = advanceTo(state, end - 10);
    const last = target(state, [3, 1]);
    state = advanceUntil(last.state, current => actions.hasExecution(current, source.ref, "vulpisfoglia/s3-attack"), 10);
    state = advanceTo(state, end + 1);
    assert.equal(source.ref.get(state).skill.activation, null);
    assert.ok(actions.hasExecution(state, source.ref, "vulpisfoglia/s3-attack"));
    near(hp(state, last.ref), 10000);
    state = advanceUntil(state, current => release(current, source.ref), 35);
    assert.ok(hp(state, last.ref) < 10000);
    state = advanceUntil(state, current => concealed(current, source.ref), 16);
    state = advanceUntil(state, current => !actions.hasExecution(current, source.ref, "vulpisfoglia/s3-attack"), 35);
    state = chargeAndRequest(state, source.ref, p.skill.sp.cost.default);
    state = advanceUntil(state, current => source.ref.get(current).skill.activation !== null, 10);
    assert.equal(concealed(state, source.ref), false);
});

test("SOL-Y grants camouflage only on first Card deployment, retries after an interrupted application and ends at skill start", () => {
    const p = resolve({ ...profile, skillIndex: 1, module: { id: "uniequip_003_vulpis", level: 3 } }, tables);
    const preset = placeOperator(battle([], {
        initialCards: [{ definition: createCard(p), unitDefinition: create(p) }],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    }), create(p), [1, 2]);
    let state = advanceTo(preset.state, 16);
    assert.equal(concealed(state, preset.ref), false);
    const card = cards.ref(cards.all(state, player(state)).find(entry => entry.unitDefinition.id === "char_4026_vulpis"));
    const request = { card, tilePosition: [2, 1], direction: "RIGHT", quote: null };
    const first = deployUnit(state, request);
    assert.ok(first.value);
    const parent = effects.forHost(first.state, first.value)
        .find(e => e.definition.id === "vulpisfoglia/first-camouflage").ref;
    let interrupted;
    state = effects.setStartedHook(first.state, parent, {
        id: "test/restart-camouflage", priority: 0,
        accepts: (current, incoming) => incoming.get(current).definition === camouflage,
        invoke(current, incoming) {
            interrupted = incoming;
            current = effects.setEnabled(current, parent, false);
            return { state: effects.setEnabled(current, parent, true), value: undefined };
        },
    });
    state = advanceTo(state, first.state.tick + 16);
    assert.equal(interrupted.get(state), undefined);
    state = effects.removeStartedHook(state, parent, "test/restart-camouflage");
    state = advanceTo(state, first.state.tick + 31);
    assert.equal(concealed(state, first.value), true);
    state = chargeAndRequest(state, first.value, p.skill.sp.cost.default);
    assert.equal(concealed(state, first.value), false);
    state = retreat(state, first.value);
    state = advanceTo(state, state.tick + card.get(state).supply.cooldown);
    const second = deployUnit(state, request);
    assert.ok(second.value);
    state = advanceTo(second.state, second.state.tick + 16);
    assert.equal(concealed(state, second.value), false);
});
