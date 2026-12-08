import { attribute, vitality } from "../../../../helpers/attribute.js";
// Contract: [content](../../../../../docs/architecture/content.md).
import { Hooks } from "../../../../../dist/core/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { isMudrockShield } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/talent.js";
import { initialize, getUnit } from "../../../../helpers/unit.js";
import { fixtureBattlefieldState } from "../../../../helpers/battlefield.js";
import { loadTables } from "../../../../../dist/data/load.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { createBattleState } from "../../../../helpers/battle.js";
import { add, remove, replace, update } from "../../../../../dist/core/unit/operations.js";
import { ref, setHook, removeHook } from "../../../../../dist/core/unit/index.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { advance as advanceBlocking } from "../../../../../dist/core/battle/blocking/index.js";
import { advance as advanceEffects, forHost, install, setEnabled, remove as removeEffect } from "../../../../../dist/core/effect/index.js";
import { stun, frozenForAlly, silence } from "../../../../../dist/core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../dist/core/effects/protection.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { advance as advanceSkill, activate, activationStarted, cancel as cancelSkill, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { ref as skillRef } from "../../../../helpers/skill.js";
import { start, advance as advanceAction, cancel as cancelAction, ref as actionRef, resolveAttackPeriod, setSpeedContribution } from "../../../../../dist/core/unit/capability/action/index.js";
import { step } from "../../../../../dist/core/battle/step.js";
import { advance as advanceLocomotion, setTarget } from "../../../../../dist/core/unit/capability/locomotion/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { resolveDefense, setContribution, setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setType } from "../../../../../dist/core/unit/capability/layer/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { Vec2 } from "../../../../../dist/core/common/vector.js";
import { turn } from "../../../../../dist/core/unit/capability/facing/index.js";

const tables = await loadTables();
const base = { module: null, elite: 2, level: 90, potential: 1, skillIndex: 1, skillLevel: 7, trust: 100 };
const moduleX = "uniequip_002_mudrok";
const baseMaxHp = 4428;
const moduleXMaxHp = 4828;
const baseAttack = 882;
const enemy = (id, position, fields = {}) => initialize({ id, position, initial: { locomotion: { mode: "WALK" } }, definition: {
    id: "enemy", hooks: Hooks.empty(), targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
    vitality: vitality(10000),
    side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] }, layer: { type: "GROUND" },
    hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
    locomotion: { halfBodyWidth: 0, speed: attribute(0.1, 0), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    ...fields,
} });
function setup(configuration = {}, targets = []) {
    const unit = initialize({ id: 0, position: [0, 0], definition: create(resolve({ ...base, ...configuration }, tables)),
        initial: { occupancy: { tile: [0, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } } });
    let battle = add(createBattleState(fixtureBattlefieldState([])), unit);
    for (const target of targets) battle = add(battle, target);
    return { unit, battle: advanceBlocking(battle) };
}
const hit = (battle, source = null, power = 100) => damage(battle, {
    source: source === null ? null : ref(getUnit(battle, source)), target: ref(getUnit(battle, 0)),
    parameters: parameters(power, "TRUE"),
});
function advanceEffectsUntil(battle, tick) {
    for (let currentTick = battle.tick + 1; currentTick <= tick; currentTick++) {
        battle = advanceEffects({ ...battle, tick: currentTick });
    }
    return battle;
}
function readShield(battle, host) {
    const effect = forHost(battle, host).find(isMudrockShield);
    if (effect?.lifecycle !== "ACTIVE") {
        return undefined;
    }
    return effect.state;
}
function wound(battle) {
    battle = hit(battle, null, 1).state;
    battle = hit(battle, null, getUnit(battle, 0).vitality.health.hp - 1000).state;
    return modify(battle, ref(getUnit(battle, 0)), -getUnit(battle, 0).skill.sp.value, false).state;
}
const approximate = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, String(actual) + " != " + expected);
function canMove(battle, unit) {
    const goal = [unit.position[0] + 0.05, unit.position[1]];
    const moved = advanceLocomotion(update(battle, ref(unit), setTarget({ nextPoint: goal, goal })), ref(unit));
    return !Vec2.equal(unit.ref.get(moved).position, unit.position);
}

test("Mudrock's shield guard recognizes its dedicated mechanism, not another blocking effect", () => {
    const fixture = setup();
    const host = ref(fixture.unit);
    const other = install(fixture.battle, host, blockOnce(), effectInitial);
    const shields = forHost(other.state, host).filter(isMudrockShield).toArray();

    assert.equal(shields.length, 1);
    assert.equal(shields[0].state.layers, 1);
    assert.equal(isMudrockShield(other.value.get(other.state)), false);
});

test("Mudrock's shield cancels environmental damage, self-heals and retains eligible HIT recovery", () => {
    const fixture = setup();
    const wounded = wound(fixture.battle);
    const restored = advanceEffectsUntil(wounded, 270);
    const result = damage(restored, {
        source: null, target: ref(getUnit(restored, 0)),
        nature: "ENVIRONMENT", hitRecovery: true,
        parameters: parameters(5000, "TRUE"),
    });
    assert.equal(result.value.received.reason, "BLOCKED");
    approximate(getUnit(result.state, 0).vitality.health.hp, 1000 + baseMaxHp * 0.2);
    assert.equal(getUnit(result.state, 0).skill.sp.value, 1);
    assert.equal(hit(result.state).value.application.hpLoss, 100);
});

test("Mudrock's shield starts a full recharge interval when broken from cap", () => {
    let battle = advanceEffectsUntil(setup().battle, 1000);
    for (let layer = 0; layer < 3; layer++) {
        const shielded = hit(battle);
        assert.equal(shielded.value.received.reason, "BLOCKED");
        battle = shielded.state;
    }
    const exhausted = hit(battle);
    assert.equal(exhausted.value.application.hpLoss, 100);
    const beforeRecovery = hit(advanceEffectsUntil(exhausted.state, 1269));
    assert.equal(beforeRecovery.value.application.hpLoss, 100);
    const recovered = hit(advanceEffectsUntil(beforeRecovery.state, 1270));
    assert.equal(recovered.value.received.reason, "BLOCKED");
    assert.equal(hit(recovered.state).value.application.hpLoss, 100);
});

test("Mudrock's shield retains recharge progress when layers below cap are consumed", () => {
    const battle = advanceEffectsUntil(setup().battle, 350);
    const first = hit(battle);
    assert.equal(first.value.received.reason, "BLOCKED");
    const second = hit(advanceEffectsUntil(first.state, 400));
    assert.equal(second.value.received.reason, "BLOCKED");
    const beforeRecovery = hit(advanceEffectsUntil(second.state, 539));
    assert.equal(beforeRecovery.value.application.hpLoss, 100);
    const recovered = hit(advanceEffectsUntil(beforeRecovery.state, 540));
    assert.equal(recovered.value.received.reason, "BLOCKED");
});

test("Mudrock's shield pauses recharge while disabled and resumes its remaining interval", () => {
    const fixture = setup();
    const shield = forHost(fixture.battle, ref(fixture.unit)).find(isMudrockShield);
    let battle = advanceEffectsUntil(hit(fixture.battle).state, 100);
    battle = setEnabled(battle, shield.ref, false);
    battle = advanceEffectsUntil(battle, 600);
    battle = setEnabled(battle, shield.ref, true);
    const beforeRecovery = hit(advanceEffectsUntil(battle, 769));
    assert.equal(beforeRecovery.value.application.hpLoss, 100);
    const recovered = hit(advanceEffectsUntil(beforeRecovery.state, 770));
    assert.equal(recovered.value.received.reason, "BLOCKED");
    assert.equal(hit(recovered.state).value.application.hpLoss, 100);
});

test("module X uses current max HP for shield healing and distinguishes blocked Sarkaz sources", () => {
    const fixture = setup({ module: { id: moduleX, level: 3 } }, [
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] }, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: ["sarkaz"] } }),
        enemy(2, [5, 0], { side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: ["sarkaz"] } }),
        enemy(3, [6, 0]),
    ]);
    let battle = update(fixture.battle, ref(fixture.unit), setMaxHpContribution({
        id: "max-hp", group: null, value: [modifier({ addition: 1000 })],
    }));
    battle = advanceEffectsUntil(wound(battle), 270);
    const shielded = hit(battle);
    approximate(getUnit(shielded.state, 0).vitality.health.hp, 1000 + (moduleXMaxHp + 1000) * 0.23);
    assert.equal(getUnit(shielded.state, 0).skill.sp.value, 3);
    approximate(hit(shielded.state, 1).value.application.hpLoss, 59.5);
    approximate(hit(shielded.state, 2).value.application.hpLoss, 70);
    assert.equal(hit(shielded.state, 3).value.application.hpLoss, 100);
});

test("APPLY-03: Mudrock requires a successful block for shield costs and benefits", () => {
    const fixture = setup({ module: { id: moduleX, level: 3 } }, [
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] }, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: ["sarkaz"] } }),
    ]);
    const ready = advanceEffectsUntil(wound(fixture.battle), 270);
    const battle = update(ready, ref(fixture.unit), setHook(hpDamage.beforeReceive, {
        id: "fix-amount", priority: 200,
        invoke: (state, _context, pending) => ({ state, value: hpDecrease.fix(pending) }),
    }));

    const shielded = hit(battle, 1);
    assert.equal(shielded.value.type, "CANCELLED");
    assert.deepEqual(shielded.value.received, {
        type: "CANCELLED", amount: 100, reason: "BLOCKED",
    });
    approximate(getUnit(shielded.state, 0).vitality.health.hp, 1000 + moduleXMaxHp * 0.23);
    assert.equal(getUnit(shielded.state, 0).skill.sp.value, 3);
    assert.equal(readShield(shielded.state, ref(getUnit(shielded.state, 0))).layers, 0);
    const request = {
        source: ref(getUnit(battle, 1)), target: ref(getUnit(battle, 0)),
        attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE", hitRecovery: true, killer: ref(getUnit(battle, 1)), parameters: parameters(100, "TRUE"),
    };
    const accepted = hpDamage.applyDamage(request, hpDamage.calculateDamage(battle, request, null), { exclude: [],
        forbidden: new Set(["BLOCKED"]),
    });
    assert.equal(accepted.value.type, "APPLIED");
    assert.deepEqual(accepted.value.received, { type: "FIXED", amount: 100 });
    assert.equal(accepted.value.application.hpLoss, 100);
    assert.equal(getUnit(accepted.state, 0).vitality.health.hp, 900);
    assert.equal(getUnit(accepted.state, 0).skill.sp.value, 1);
    assert.equal(readShield(accepted.state, ref(getUnit(accepted.state, 0))).layers, 1);

    const ordinary = update(battle, ref(fixture.unit), removeHook(hpDamage.beforeReceive, "fix-amount"));
    const reduced = hpDamage.applyDamage(request, hpDamage.calculateDamage(ordinary, request, null), { exclude: [],
        forbidden: new Set(["BLOCKED"]),
    });
    assert.equal(reduced.value.type, "APPLIED");
    assert.equal(reduced.value.received.type, "NORMAL");
    approximate(reduced.value.application.hpLoss, 59.5);
    approximate(getUnit(reduced.state, 0).vitality.health.hp, 940.5);
    assert.equal(getUnit(reduced.state, 0).skill.sp.value, 1);
    assert.equal(readShield(reduced.state, ref(getUnit(reduced.state, 0))).layers, 1);

    const missed = update(ordinary, ref(fixture.unit), setHook(hpDamage.beforeReceive, {
        id: "evade", priority: 200,
        invoke(state, context, pending) {
            return { state, value: hpDecrease.cancel(pending, "MISS", context.forbidden) };
        },
    }));
    const cancelled = hpDamage.applyDamage(request, hpDamage.calculateDamage(missed, request, null), null);
    assert.equal(cancelled.value.type, "CANCELLED");
    assert.equal(cancelled.value.received.reason, "MISS");
    assert.equal(getUnit(cancelled.state, 0).vitality.health.hp, 1000);
    assert.equal(getUnit(cancelled.state, 0).skill.sp.value, 0);
    assert.equal(readShield(cancelled.state, ref(getUnit(cancelled.state, 0))).layers, 1);
});

test("S2 waits for an eligible target without spending its SP", () => {
    const fixture = setup({}, [enemy(1, [5, 0])]);
    const ready = modify(fixture.battle, ref(fixture.unit), 5, false).state;
    const result = activate(ready, skillRef(getUnit(ready, 0)), null);
    assert.equal(result.value, null);
    assert.equal(getUnit(result.state, 0).skill.sp.value, 5);
});

test("S2 replaces normal recovery, binds at release, heals before damage and outputs in bound UID order", () => {
    const fixture = setup({}, [enemy(1, [1, 0]), enemy(2, [0.8, 0]),
        enemy(3, [1, 0], { layer: { type: "AIR" } })]);
    let battle = wound(fixture.battle);
    battle = turn(battle, ref(fixture.unit), "LEFT");
    const normal = fixture.unit.action.actions.get("normal-attack").definition;
    const ordinary = start(battle, actionRef(fixture.unit.action.actions.get(normal)));
    battle = ordinary.state;
    for (let tick = 0; tick <= 19; tick++) battle = advanceAction({ ...battle, tick }, ordinary.value);
    assert.equal(getUnit(battle, 0).facing.direction, "RIGHT");
    assert.ok([1, 2].some(id => getUnit(battle, id).vitality.health.hp < 10000));
    battle = modify(battle, ref(fixture.unit), 5, false).state;
    battle = update(battle, ref(fixture.unit), setAttackContribution({
        id: "attack", group: null, value: [modifier({ addition: 100 })],
    }));
    const beforeFirst = getUnit(battle, 1).vitality.health.hp;
    const beforeSecond = getUnit(battle, 2).vitality.health.hp;
    battle = advanceSkill(battle, ref(fixture.unit));
    assert.equal(getUnit(battle, 0).action.actions.get(normal.id).cooldown.readyAtTick, battle.tick);
    battle = turn(battle, ref(fixture.unit), "LEFT");
    const action = fixture.unit.action.actions.get("mudrock/s2").definition;
    const started = start(battle, actionRef(fixture.unit.action.actions.get(action)));
    assert.notEqual(started.value, null);
    const activation = getUnit(started.state, 0).skill.activation.ref;
    assert.equal(getUnit(started.state, 1).vitality.health.hp, beforeFirst);
    battle = update(started.state, ref(getUnit(started.state, 2)), setType("AIR"));
    battle = update(battle, ref(getUnit(battle, 3)), setType("GROUND"));
    const hits = [];
    for (const id of [1, 2, 3]) {
        battle = update(battle, ref(getUnit(battle, id)), setHook(hpDamage.beforeReceive, {
            id: "record-hit", priority: 200,
            invoke(state, _context, pending) {
                hits.push(id);
                approximate(getUnit(state, 0).vitality.health.hp, 1000 + baseMaxHp * 0.05);
                if (id === 1) {
                    state = update(state, ref(getUnit(state, 3)), setType("AIR"));
                    state = update(state, ref(getUnit(state, 2)), setType("GROUND"));
                }
                return { state, value: pending };
            },
        }));
    }
    for (let tick = 19; tick < 39; tick++) battle = advanceAction({ ...battle, tick }, started.value);
    assert.deepEqual(hits, []);
    assert.equal(getUnit(battle, 0).vitality.health.hp, 1000);
    battle = advanceAction({ ...battle, tick: 39 }, started.value);
    assert.equal(getUnit(battle, 0).facing.direction, "LEFT");
    const amount = (baseAttack + 100) * 2.1;
    assert.deepEqual(hits, [1, 3]);
    approximate(getUnit(battle, 1).vitality.health.hp, beforeFirst - amount);
    approximate(getUnit(battle, 2).vitality.health.hp, beforeSecond);
    approximate(getUnit(battle, 3).vitality.health.hp, 10000 - amount);
    approximate(getUnit(battle, 0).vitality.health.hp, 1000 + baseMaxHp * 0.05);
    assert.equal(getUnit(battle, 0).skill.sp.value, 0);
    assert.equal(getUnit(battle, 0).skill.activation.ref, activation);

    assert.equal(canMove(battle, getUnit(battle, 1)), false);
    const stunned = forHost(battle, ref(getUnit(battle, 1))).find(effect => effect.definition === stun);
    assert.equal(stunned.resistable, true);
    assert.deepEqual(stunned.expiration, { type: "DURATION", duration: 18, remaining: 18, rate: [] });
    const recovered = advanceEffectsUntil(battle, battle.tick + 18);
    assert.equal(canMove(recovered, getUnit(recovered, 1)), true);

    battle = advanceAction({ ...battle, tick: 66 }, started.value);
    assert.equal(getUnit(battle, 0).skill.activation.ref, activation);
    battle = advanceAction({ ...battle, tick: 67 }, started.value);
    assert.equal(getUnit(battle, 0).skill.activation, null);
    assert.equal(started.value.get(battle), undefined);
    assert.deepEqual(hits, [1, 3]);
});

test("S2 interrupts an ordinary attack before its authored release and prevents a late normal hit", () => {
    const fixture = setup({}, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    const normal = fixture.unit.action.actions.get("normal-attack").definition;
    const pending = start(fixture.battle, actionRef(host.get(fixture.battle).action.actions.get(normal)));
    let battle = pending.state;
    for (let tick = 0; tick <= 5; tick++) battle = advanceAction({ ...battle, tick }, pending.value);
    assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
    battle = modify(battle, host, 5 - getUnit(battle, 0).skill.sp.value, false).state;
    const activated = activate(battle, skillRef(getUnit(battle, 0)), null);
    assert.notEqual(activated.value, null);
    battle = activated.state;
    assert.equal(pending.value.get(battle), undefined);
    const action = fixture.unit.action.actions.get("mudrock/s2").definition;
    const special = start(battle, actionRef(host.get(battle).action.actions.get(action)));
    assert.notEqual(special.value, null);
    battle = special.state;
    for (let tick = 5; tick < 25; tick++) {
        battle = advanceAction({ ...battle, tick }, pending.value);
        battle = advanceAction(battle, special.value);
    }
    assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
    battle = advanceAction({ ...battle, tick: 25 }, special.value);
    const afterSkill = 10000 - baseAttack * 2.1;
    approximate(getUnit(battle, 1).vitality.health.hp, afterSkill);
    for (let tick = 26; tick <= 53; tick++) {
        battle = advanceAction({ ...battle, tick }, pending.value);
        battle = advanceAction(battle, special.value);
    }
    approximate(getUnit(battle, 1).vitality.health.hp, afterSkill);
});

test("Mudrock S2 uses its independent area even with an empty ordinary attack range", () => {
    const fixture = setup({}, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    let battle = update(fixture.battle, host, setTiles([]));
    assert.equal(start(battle, actionRef(host.get(battle).action.actions.get("normal-attack"))).value, null);
    battle = modify(battle, host, 5 - host.get(battle).skill.sp.value, false).state;
    const activated = activate(battle, skillRef(host.get(battle)), null);
    assert.notEqual(activated.value, null);
    const special = start(activated.state, actionRef(host.get(activated.state).action.actions.get("mudrock/s2")));
    assert.notEqual(special.value, null);
    battle = advanceAction({ ...special.state, tick: 20 }, special.value);
    approximate(getUnit(battle, 1).vitality.health.hp, 10000 - baseAttack * 2.1);
    assert.deepEqual(host.get(battle).range.tiles, []);
});

test("S2 occupies its scaled root animation, including its uncapped slower recovery", () => {
    for (const [speedBonus, releaseTick, endTick] of [[100, 10, 24], [-50, 40, 96]]) {
        const fixture = setup({}, [enemy(1, [1, 0])]);
        const host = ref(fixture.unit);
        let battle = update(fixture.battle, host, setSpeedContribution({
            id: "attack-speed", group: null, value: [modifier({ addition: speedBonus })],
        }));
        battle = modify(battle, host, 5, false).state;
        battle = advanceSkill(battle, host);
        const action = actionRef(host.get(battle).action.actions.get("mudrock/s2"));
        const started = start(battle, action);
        assert.notEqual(started.value, null);
        assert.deepEqual(action.get(started.state).cooldown, { periodTicks: endTick, readyAtTick: endTick });
        battle = advanceAction({ ...started.state, tick: releaseTick - 1 }, started.value);
        assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
        battle = advanceAction({ ...battle, tick: releaseTick }, started.value);
        approximate(getUnit(battle, 1).vitality.health.hp, 10000 - baseAttack * 2.1);
        battle = advanceAction({ ...battle, tick: endTick - 1 }, started.value);
        assert.notEqual(host.get(battle).skill.activation, null);
        battle = advanceAction({ ...battle, tick: endTick }, started.value);
        assert.equal(host.get(battle).skill.activation, null);
        assert.equal(started.value.get(battle), undefined);
    }
});

test("S2 blocks repeated HIT recovery through its entire root, then allows a fresh activation", () => {
    const fixture = setup({}, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    let battle = modify(fixture.battle, host, 5, false).state;
    battle = step(battle, []);
    const activation = host.get(battle).skill.activation.ref;
    const execution = host.get(battle).action.actions.get("mudrock/s2").execution.ref;

    for (let tick = 1; tick <= 48; tick++) {
        for (let index = 0; index < 5; index++) {
            battle = hit(battle, 1, 1).state;
            assert.equal(host.get(battle).skill.sp.value, 0);
        }
        battle = step(battle, []);
        assert.equal(host.get(battle).skill.activation?.ref, tick < 48 ? activation : undefined);
        approximate(getUnit(battle, 1).vitality.health.hp, tick < 20 ? 10000 : 10000 - baseAttack * 2.1);
        if (tick < 48) {
            assert.equal(host.get(battle).action.actions.get("mudrock/s2").execution.ref, execution);
            assert.equal(host.get(battle).action.actions.get("normal-attack").execution, null);
        }
    }
    assert.equal(execution.get(battle), undefined);
    assert.notEqual(host.get(battle).action.actions.get("normal-attack").execution, null);

    for (let sp = 1; sp <= 5; sp++) {
        battle = hit(battle, 1, 1).state;
        assert.equal(host.get(battle).skill.sp.value, sp);
        battle = step(battle, []);
    }
    assert.notEqual(host.get(battle).skill.activation, null);
    assert.notEqual(host.get(battle).skill.activation.ref, activation);
    assert.notEqual(host.get(battle).action.actions.get("mudrock/s2").execution.ref, execution);
    assert.equal(host.get(battle).action.actions.get("normal-attack").execution, null);
    approximate(getUnit(battle, 1).vitality.health.hp, 10000 - baseAttack * 2.1);
});

test("S2 still heals and ends after an accepted activation loses its sole target", () => {
    const fixture = setup({}, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    let battle = modify(wound(fixture.battle), host, 5, false).state;
    battle = advanceSkill(battle, host);
    assert.notEqual(host.get(battle).skill.activation, null);
    battle = update(battle, ref(getUnit(battle, 1)), setType("AIR"));
    const started = start(battle, actionRef(host.get(battle).action.actions.get("mudrock/s2")));
    assert.notEqual(started.value, null);
    battle = advanceAction({ ...started.state, tick: 20 }, started.value);
    approximate(host.get(battle).vitality.health.hp, 1000 + baseMaxHp * 0.05);
    assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
    assert.equal(host.get(battle).skill.sp.value, 0);
    battle = advanceAction({ ...battle, tick: 48 }, started.value);
    assert.equal(host.get(battle).skill.activation, null);
});

test("S2 action interruption ends its captured activation without another output", () => {
    for (const interruptionTick of [5, 30]) {
        const fixture = setup({}, [enemy(1, [1, 0])]);
        const host = ref(fixture.unit);
        let battle = modify(wound(fixture.battle), host, 5, false).state;
        battle = advanceSkill(battle, host);
        const activation = host.get(battle).skill.activation.ref;
        const started = start(battle, actionRef(host.get(battle).action.actions.get("mudrock/s2")));
        battle = advanceAction({ ...started.state, tick: interruptionTick }, started.value);
        battle = cancelAction(battle, started.value, "INTERRUPTED");
        assert.equal(activation.get(battle), undefined);
        assert.equal(started.value.get(battle), undefined);
        const after = advanceAction({ ...battle, tick: 48 }, started.value);
        const released = interruptionTick >= 20;
        approximate(host.get(after).vitality.health.hp, 1000 + (released ? baseMaxHp * 0.05 : 0));
        approximate(getUnit(after, 1).vitality.health.hp, 10000 - (released ? baseAttack * 2.1 : 0));
        assert.equal(host.get(after).skill.sp.value, 0);
    }
});

test("Ending the S2 activation cancels its execution without releasing or affecting a replacement activation", () => {
    const fixture = setup({}, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    let battle = modify(wound(fixture.battle), host, 5, false).state;
    battle = advanceSkill(battle, host);
    const oldActivation = host.get(battle).skill.activation.ref;
    const started = start(battle, actionRef(host.get(battle).action.actions.get("mudrock/s2")));
    battle = cancelSkill({ ...started.state, tick: 5 }, oldActivation, "TEST");
    assert.equal(started.value.get(battle), undefined);
    assert.equal(oldActivation.get(battle), undefined);
    assert.ok(battle.events.some(event => event.type === "ACTION_CANCELLED"));
    battle = modify(battle, host, 5, false).state;
    battle = advanceSkill(battle, host);
    const replacement = host.get(battle).skill.activation.ref;
    assert.notEqual(oldActivation, replacement);
    battle = advanceAction({ ...battle, tick: 20 }, started.value);
    assert.equal(host.get(battle).vitality.health.hp, 1000);
    assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
    battle = advanceAction({ ...battle, tick: 48 }, started.value);
    assert.equal(host.get(battle).skill.activation.ref, replacement);
    assert.equal(battle.events.some(event => event.type === "ACTION_RELEASED"), false);
});

test("Mudrock rejects the unimplemented module Y instead of applying module X behavior", () => {
    assert.throws(() => resolve({ ...base, module: { id: "uniequip_003_mudrok", level: 3 } }, tables), RangeError);
});

test("Mudrock resolves distinct S1, S2 and S3 parameters at their unlock and mastery boundaries", () => {
    const build = (overrides) => resolve({ ...base, ...overrides }, tables);
    const low = build({ elite: 0, level: 1, skillIndex: 0, skillLevel: 1 }).skill;
    assert.equal(low.type, "S1");
    assert.equal(low.id, "skcom_def_up[3]");
    assert.deepEqual(low.sp.recovery, { type: "TIME" });
    assert.equal(low.cost, 45);
    assert.equal(low.sp.initial, 0);
    assert.equal(low.defense, 0.3);
    assert.equal(low.durationTicks, 1200);
    const mastery = build({ skillIndex: 0, skillLevel: 10, module: { id: moduleX, level: 3 } }).skill;
    assert.equal(mastery.type, "S1");
    assert.equal(mastery.defense, 1);
    assert.equal(mastery.cost, 30);
    assert.equal(mastery.sp.initial, 15);
    const s2 = build({}).skill;
    assert.equal(s2.type, "S2");
    assert.deepEqual(s2.sp.recovery, { type: "HIT", amount: 1 });
    assert.equal(s2.cost, 5);
    assert.equal(s2.attackScale, 2.1);
    assert.equal(s2.range.length, 9);
    assert.throws(() => build({ elite: 0, level: 1, skillIndex: 1, skillLevel: 1 }), /locked/);
    assert.throws(() => build({ elite: 1, level: 60, skillIndex: 0, skillLevel: 8 }), /higher elite/);
    assert.throws(() => build({ elite: 1, level: 80, skillIndex: 2, skillLevel: 7 }), /locked/);
    const lowS3 = build({ skillIndex: 2, skillLevel: 1 }).skill;
    assert.equal(lowS3.type, "S3");
    assert.deepEqual(lowS3.sp.recovery, { type: "TIME" });
    assert.equal(lowS3.cost, 35);
    assert.equal(lowS3.sp.initial, 10);
    assert.equal(lowS3.attack, 0.7);
    assert.equal(lowS3.defense, 0.3);
    assert.equal(lowS3.stunTicks, 90);
    const masteryS3 = build({ skillIndex: 2, skillLevel: 10, module: { id: moduleX, level: 3 } }).skill;
    assert.equal(masteryS3.type, "S3");
    assert.equal(masteryS3.cost, 25);
    assert.equal(masteryS3.sp.initial, 15);
    assert.equal(masteryS3.durationTicks, 900);
    assert.equal(masteryS3.shelterTicks, 300);
    assert.equal(masteryS3.range.length, 13);
    assert.equal(masteryS3.moveSpeed, -0.6);
    assert.equal(masteryS3.attack, 1.4);
    assert.equal(masteryS3.defense, 0.8);
    assert.equal(masteryS3.interval, -0.3);
    assert.equal(masteryS3.stunTicks, 150);
});

test("S1 uses time-recovered SP and a temporary defense contribution without changing normal attack", () => {
    const fixture = setup({ skillIndex: 0 }, [enemy(1, [1, 0])]);
    const host = ref(fixture.unit);
    let battle = update(fixture.battle, host, setContribution("defense", {
        id: "other-defense", group: null, value: [modifier({ multiplier: 0.1 })],
    }));
    const normal = host.get(battle).action.actions.get("normal-attack");
    assert.equal(host.get(battle).action.actions.size, 1);
    assert.equal(host.get(battle).skill.definition.activation.trigger, "MANUAL");
    approximate(resolveDefense(battle, host.get(battle)), 662 * 1.1);
    assert.equal(host.get(battle).skill.sp.value, 10);
    assert.equal(activate(battle, skillRef(host.get(battle)), null).value, null);
    // Non-module shield cancels the hit, but S1 is TIME rather than HIT.
    battle = hit(battle).state;
    assert.equal(host.get(battle).skill.sp.value, 10);
    for (let tick = 1; tick <= 30; tick++) {
        battle = advanceSkill({ ...battle, tick }, host);
    }
    assert.equal(host.get(battle).skill.sp.value, 11);
    battle = modify(battle, host, 24, false).state;
    battle = advanceSkill(battle, host);
    assert.equal(host.get(battle).skill.activation, null);

    const begun = start(battle, actionRef(normal));
    assert.notEqual(begun.value, null);
    battle = begun.state;
    for (let tick = 30; tick <= 35; tick++) battle = advanceAction({ ...battle, tick }, begun.value);
    const cooldown = actionRef(normal).get(battle).cooldown;
    const activated = activate(battle, skillRef(host.get(battle)), null);
    assert.notEqual(activated.value, null);
    battle = activated.state;
    assert.equal(host.get(battle).skill.sp.value, 0);
    assert.equal(begun.value.get(battle)?.lifecycle, "ACTIVE");
    assert.deepEqual(actionRef(normal).get(battle).cooldown, cooldown);
    approximate(resolveDefense(battle, host.get(battle)), 662 * 1.7);
    const incoming = damage(battle, { source: null, target: host, parameters: parameters(2000) });
    approximate(incoming.value.application.hpLoss, 2000 - 662 * 1.7);
    battle = incoming.state;
    for (let tick = 36; tick <= 65; tick++) {
        battle = advanceSkill({ ...battle, tick }, host);
        battle = advanceAction(battle, begun.value);
    }
    approximate(getUnit(battle, 1).vitality.health.hp, 10000 - baseAttack);
    assert.equal(host.get(battle).skill.sp.value, 0);
    battle = advanceSkill({ ...battle, tick: 1234 }, host);
    assert.notEqual(host.get(battle).skill.activation, null);
    battle = advanceSkill({ ...battle, tick: 1235 }, host);
    assert.equal(host.get(battle).skill.activation, null);
    approximate(resolveDefense(battle, host.get(battle)), 662 * 1.1);
    approximate(damage(battle, { source: null, target: host, parameters: parameters(2000) }).value.application.hpLoss, 2000 - 662 * 1.1);
    for (let tick = 1236; tick <= 1265; tick++) battle = advanceSkill({ ...battle, tick }, host);
    assert.equal(host.get(battle).skill.sp.value, 1);
});

test("Mudrock S1 retains module X shield recovery, while the active skill blocks SP grants", () => {
    const fixture = setup({ skillIndex: 0, module: { id: moduleX, level: 3 } });
    const host = ref(fixture.unit);
    let battle = hit(fixture.battle).state;
    assert.equal(host.get(battle).skill.sp.value, 12);
    battle = modify(battle, host, 23, false).state;
    battle = activate(battle, skillRef(host.get(battle)), null).state;
    assert.equal(host.get(battle).skill.sp.value, 0);
    battle = advanceEffectsUntil(battle, 270);
    const shielded = hit(battle);
    assert.equal(shielded.value.received.reason, "BLOCKED");
    assert.equal(host.get(shielded.state).skill.sp.value, 0);
    assert.equal(readShield(shielded.state, host).layers, 0);
});

function moveSpeed(battle, id) {
    const self = getUnit(battle, id);
    return resolveAttribute(self.definition.locomotion.speed, self.locomotion.speed, battle, self);
}
const chooseAction = (battle, host) => host.get(battle).definition.action.select(battle, host.get(battle)).value;
function chargeS3(battle, host) {
    return modify(battle, host, host.get(battle).skill.definition.activation.cost, false).state;
}

test("S3 closes for ten seconds: interrupts a pending attack, releases blocking, protects HP and rejects the three abnormal effects", () => {
    const fixture = setup({ skillIndex: 2 }, [
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] } }),
        enemy(2, [1, 0], { layer: { type: "AIR" } }),
        enemy(3, [0, 2]),
        enemy(4, [4, 0]),
    ]);
    const host = ref(fixture.unit);
    let battle = fixture.battle;
    assert.equal(host.get(battle).blocker.relations.length, 1);
    const ordinary = start(battle, actionRef(host.get(battle).action.actions.get("normal-attack")));
    assert.notEqual(ordinary.value, null);
    battle = ordinary.state;
    battle = advanceAction(battle, ordinary.value);
    battle = update(battle, host, setTiles([]));
    // Conditions applied by a nested start notification before onStart must
    // be purified by the anti components, not merely muted until awakening.
    battle = update(battle, host, setHook(activationStarted, {
        id: "apply-conditions-at-activation",
        priority: 0,
        invoke(state) {
            for (const effect of [stun, frozenForAlly, silence]) {
                state = install(state, host, effect, effectInitial).state;
            }
            return { state, value: undefined };
        },
    }));
    const ready = chargeS3(battle, host);
    const started = activate(ready, skillRef(host.get(ready)), null);
    assert.notEqual(started.value, null);
    battle = started.state;
    assert.deepEqual(chooseAction(battle, host), []);
    assert.equal(host.get(battle).blocker.relations.length, 0);
    assert.equal(ordinary.value.get(battle), undefined);
    assert.equal(start(battle, actionRef(host.get(battle).action.actions.get("normal-attack"))).value, null);
    assert.equal(start(battle, actionRef(host.get(battle).action.actions.get("mudrock/s3"))).value, null);
    assert.equal(isInvincible(battle, host), true);
    const shieldBefore = readShield(battle, host);
    const incoming = hit(battle);
    assert.equal(incoming.value.type, "REJECTED");
    assert.equal(host.get(incoming.state).vitality.health.hp, baseMaxHp);
    assert.deepEqual(readShield(incoming.state, host), shieldBefore);
    battle = incoming.state;
    for (const condition of [stun, frozenForAlly, silence]) {
        assert.equal(forHost(battle, host).some(effect => effect.definition === condition), false);
        assert.equal(install(battle, host, condition, effectInitial).value, null);
    }
    approximate(resolveAttack(battle, host.get(battle)), baseAttack);
    approximate(resolveDefense(battle, host.get(battle)), 662);
    approximate(resolveAttackPeriod(host.get(battle)), 48);
    for (const id of [1, 2, 3]) approximate(moveSpeed(battle, id), 0.04);
    approximate(moveSpeed(battle, 4), 0.1);
    battle = advanceBlocking(battle);
    assert.equal(host.get(battle).blocker.relations.length, 0);
    // The ongoing aura follows membership, rather than the initial target list.
    battle = replace(battle, [
        { ...getUnit(battle, 3), position: [4, 0] },
        { ...getUnit(battle, 4), position: [0, 2] },
    ]);
    battle = advanceEffectsUntil(battle, 1);
    approximate(moveSpeed(battle, 3), 0.1);
    approximate(moveSpeed(battle, 4), 0.04);
    battle = advanceEffectsUntil(battle, 299);
    battle = advanceSkill(battle, host);
    assert.equal(isInvincible(battle, host), true);
    assert.deepEqual(chooseAction(battle, host), []);
    assert.equal(getUnit(battle, 1).vitality.health.hp, 10000);
    battle = advanceSkill(advanceEffectsUntil(battle, 300), host);
    assert.equal(isInvincible(battle, host), false);
    assert.deepEqual(chooseAction(battle, host), ["mudrock/s3"]);
    approximate(resolveAttack(battle, host.get(battle)), baseAttack * 2);
    approximate(resolveDefense(battle, host.get(battle)), 662 * 1.5);
    approximate(resolveAttackPeriod(host.get(battle)), 48 * 0.7);
    for (const id of [1, 2, 3, 4]) approximate(moveSpeed(battle, id), 0.1);
    for (const id of [1, 4]) {
        const target = ref(getUnit(battle, id));
        const applied = forHost(battle, target).find(effect => effect.definition === stun);
        assert.equal(applied.resistable, true);
        assert.equal(applied.expiration.remaining, 105);
        assert.equal(canMove(battle, getUnit(battle, id)), false);
    }
    for (const id of [2, 3]) assert.equal(forHost(battle, ref(getUnit(battle, id))).some(effect => effect.definition === stun), false);
    for (const condition of [stun, frozenForAlly, silence]) assert.notEqual(install(battle, host, condition, effectInitial).value, null);
    battle = advanceBlocking(battle);
    assert.equal(host.get(battle).blocker.relations.length, 1);
    assert.equal(host.get(battle).skill.sp.value, 0);
});

test("S3 shelter repairs lost slow effects without replacing retained children", () => {
    const fixture = setup({ skillIndex: 2 }, [
        enemy(1, [4, 0]), enemy(2, [1, 0]), enemy(3, [1, 0]), enemy(4, [0, 2]),
    ]);
    const host = ref(fixture.unit);
    let battle = chargeS3(fixture.battle, host);
    battle = activate(battle, skillRef(host.get(battle)), null).state;
    const slow = (battle, id) => forHost(battle, ref(getUnit(battle, id))).find(effect => effect.definition.id === "mudrock/s3-slow");
    const missing = slow(battle, 2);
    const retained = slow(battle, 3);
    const leaving = slow(battle, 4);
    battle = removeEffect(battle, missing.ref);
    battle = replace(battle, [
        { ...getUnit(battle, 1), position: [1, 0] },
        { ...getUnit(battle, 4), position: [4, 0] },
    ]);

    battle = advanceEffectsUntil(battle, 1);
    const incoming = slow(battle, 1);
    const repaired = slow(battle, 2);
    assert.notEqual(repaired.ref, missing.ref);
    assert.equal(slow(battle, 3).ref, retained.ref);
    assert.equal(leaving.ref.get(battle), undefined);
    assert.ok(incoming.id < repaired.id);

    battle = advanceEffectsUntil(battle, 2);
    for (const [id, expected] of [[1, incoming], [2, repaired], [3, retained]]) {
        assert.equal(slow(battle, id).ref, expected.ref);
        approximate(moveSpeed(battle, id), 0.04);
    }
    approximate(moveSpeed(battle, 4), 0.1);
});

test("S3 attacks the block-count limit with a blocked prefix and UID-ordered range fill, and restores ordinary attack on expiry", () => {
    const fixture = setup({ skillIndex: 2 }, [
        enemy(1, [1, 0]),
        enemy(2, [1, 0]),
        enemy(3, [1, 0], { targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(2, -2, 2), restrictions: [] } }),
        enemy(4, [0, 2]),
        enemy(8, [0.6, 0], { blockable: { volume: 1, restrictions: [] } }),
    ]);
    const host = ref(fixture.unit);
    const originalRange = host.get(fixture.battle).range.tiles;
    let battle = chargeS3(fixture.battle, host);
    battle = activate(battle, skillRef(host.get(battle)), null).state;
    battle = advanceEffectsUntil(battle, 300);
    assert.deepEqual(chooseAction(battle, host), []);
    battle = advanceSkill(battle, host);
    assert.deepEqual(chooseAction(battle, host), ["mudrock/s3"]);
    battle = advanceBlocking(battle);
    assert.deepEqual(host.get(battle).range.tiles, originalRange);
    const special = actionRef(host.get(battle).action.actions.get("mudrock/s3"));
    const started = start(battle, special);
    assert.notEqual(started.value, null);
    assert.deepEqual(started.value.get(started.state).state.round.targets.map(target => target.id), [8, 1, 2]);
    battle = started.state;
    for (let tick = 300; tick <= 316; tick++) battle = advanceAction({ ...battle, tick }, started.value);
    assert.equal(getUnit(battle, 8).vitality.health.hp, 10000);
    battle = advanceAction({ ...battle, tick: 317 }, started.value);
    for (const id of [1, 2, 8]) approximate(getUnit(battle, id).vitality.health.hp, 10000 - baseAttack * 2);
    for (const id of [3, 4]) assert.equal(getUnit(battle, id).vitality.health.hp, 10000);
    assert.deepEqual(host.get(battle).range.tiles, originalRange);
    battle = advanceAction({ ...battle, tick: 899 }, started.value);
    battle = advanceSkill(battle, host);
    assert.notEqual(host.get(battle).skill.activation, null);
    const late = start(battle, special);
    assert.notEqual(late.value, null);
    battle = advanceSkill({ ...late.state, tick: 900 }, host);
    assert.equal(late.value.get(battle), undefined);
    assert.equal(host.get(battle).skill.activation, null);
    assert.deepEqual(chooseAction(battle, host), ["normal-attack"]);
    approximate(resolveAttack(battle, host.get(battle)), baseAttack);
    approximate(resolveDefense(battle, host.get(battle)), 662);
    approximate(resolveAttackPeriod(host.get(battle)), 48);
    assert.equal(host.get(battle).action.actions.get("normal-attack").cooldown.readyAtTick, 900);
    battle = advanceSkill({ ...battle, tick: 901 }, host);
    assert.equal(host.get(battle).skill.sp.value, 0);
});

test("S3 cancellation and retreat during shelter remove protection, blocking restrictions and every aura child without waking or stunning", () => {
    const fixture = setup({ skillIndex: 2 }, [enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] } })]);
    const host = ref(fixture.unit);
    const pending = start(fixture.battle, actionRef(host.get(fixture.battle).action.actions.get("normal-attack")));
    assert.notEqual(pending.value, null);
    const ready = chargeS3(pending.state, host);
    const activated = activate(ready, skillRef(host.get(ready)), null);
    assert.equal(pending.value.get(activated.state), undefined);
    approximate(moveSpeed(activated.state, 1), 0.04);
    let battle = cancelSkill(activated.state, activated.value, "TEST");
    assert.equal(host.get(battle).skill.activation, null);
    assert.equal(isInvincible(battle, host), false);
    assert.deepEqual(chooseAction(battle, host), ["normal-attack"]);
    approximate(moveSpeed(battle, 1), 0.1);
    assert.equal(forHost(battle, ref(getUnit(battle, 1))).some(effect => effect.definition === stun), false);
    assert.notEqual(install(battle, host, silence, effectInitial).value, null);
    battle = advanceBlocking(battle);
    assert.equal(host.get(battle).blocker.relations.length, 1);
    // The same original activation, ending because the source retreats.
    const departed = remove(activated.state, host, { reason: "RETREAT" });
    assert.equal(host.get(departed), undefined);
    approximate(moveSpeed(departed, 1), 0.1);
    assert.equal(forHost(departed, ref(getUnit(departed, 1))).some(effect => effect.definition.id.startsWith("mudrock/s3")), false);
});

test("Mudrock's shield uses default receiving priority and retains its position across disable and re-enable", () => {
    const fixture = setup();
    const host = ref(fixture.unit);
    const shield = forHost(fixture.battle, host).find(isMudrockShield);
    const peer = install(fixture.battle, host, blockOnce(), effectInitial);
    const higher = install(peer.state, host, blockOnce(1), effectInitial);
    const first = hit(higher.state);
    assert.equal(first.value.received.reason, "BLOCKED");
    assert.equal(higher.value.get(first.state), undefined);
    assert.notEqual(peer.value.get(first.state), undefined);
    assert.equal(readShield(first.state, host).layers, 1);

    const disabled = setEnabled(first.state, shield.ref, false);
    const whileDisabled = hit(disabled);
    assert.equal(whileDisabled.value.received.reason, "BLOCKED");
    assert.equal(peer.value.get(whileDisabled.state), undefined);
    assert.equal(shield.ref.get(whileDisabled.state).state.layers, 1);

    const reenabled = setEnabled(disabled, shield.ref, true);
    const afterEnable = hit(reenabled);
    assert.equal(afterEnable.value.received.reason, "BLOCKED");
    assert.notEqual(peer.value.get(afterEnable.state), undefined);
    assert.equal(readShield(afterEnable.state, host).layers, 0);
});

test("Mudrock's independent Sarkaz and module reductions do not depend on shield lifecycle", () => {
    const fixture = setup({ module: { id: moduleX, level: 3 } }, [
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] }, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: ["sarkaz"] } }),
        enemy(2, [5, 0], { side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: ["sarkaz"] } }),
        enemy(3, [6, 0]),
    ]);
    const host = ref(fixture.unit);
    const shield = forHost(fixture.battle, host).find(isMudrockShield);
    const blocked = hit(fixture.battle, 1);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    approximate(blocked.value.received.amount, 59.5);
    const disabled = setEnabled(fixture.battle, shield.ref, false);
    const removed = removeEffect(disabled, shield.ref);
    assert.equal(host.get(removed).hooks.find(hpDecrease.receiving, `mudrock/shield/${shield.id}`), undefined);
    for (const battle of [disabled, removed]) {
        approximate(hit(battle, 1).value.application.hpLoss, 59.5);
        approximate(hit(battle, 2).value.application.hpLoss, 70);
        assert.equal(hit(battle, 3).value.application.hpLoss, 100);
    }
    assert.equal(shield.ref.get(disabled).state.layers, 1);
    const fixed = update(disabled, host, setHook(hpDecrease.receiving, {
        id: "fix-amount", priority: 1,
        invoke: (state, _context, pending) => ({ state, value: hpDecrease.fix(pending) }),
    }));
    assert.deepEqual(hit(fixed, 1).value.received, { type: "FIXED", amount: 100 });
});
