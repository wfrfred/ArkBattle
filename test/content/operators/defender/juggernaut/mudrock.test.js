import { attribute, vitality } from "../../../../helpers/attribute.js";
// Contract: [content](../../../../../docs/architecture/content.md).
import { Hooks } from "../../../../../dist/core/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { isMudrockShield } from "../../../../../dist/content/operators/defender/juggernaut/mudrock/effect.js";
import { initialize, getUnit } from "../../../../helpers/unit.js";
import { fixtureBattlefieldState } from "../../../../helpers/battlefield.js";
import { loadTables } from "../../../../../dist/data/load.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { createBattleState } from "../../../../helpers/battle.js";
import { add, update } from "../../../../../dist/core/unit/operations.js";
import { ref, setHook, removeHook } from "../../../../../dist/core/unit/index.js";
import * as hpDamage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { advance as advanceBlocking } from "../../../../../dist/core/battle/blocking/index.js";
import { advance as advanceEffects, forHost, install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { advance as advanceSkill, activate, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { ref as skillRef } from "../../../../helpers/skill.js";
import { start, advance as advanceAction, ref as actionRef } from "../../../../../dist/core/unit/capability/action/index.js";
import { advance as advanceLocomotion, setTarget } from "../../../../../dist/core/unit/capability/locomotion/index.js";
import { setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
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
    id: "enemy", hooks: Hooks.empty(), targetable: { category: "DEFAULT", taunt: attribute(0, -2, 2), restrictions: [] },
    vitality: vitality(10000),
    classification: { type: "ENEMY", side: "ENEMY", filterTags: [], rank: "NORMAL" }, layer: { type: "GROUND" },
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
    const { layers, timer } = effect.state;
    return { layers, timer };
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

test("Mudrock's shield keeps recharging while capped", () => {
    const fixture = setup();
    let battle = hit(fixture.battle).state;
    battle = advanceEffectsUntil(battle, 1000);
    assert.equal(readShield(battle, ref(getUnit(battle, 0))).layers, 3);
    for (let layer = 0; layer < 3; layer++) battle = hit(battle).state;
    const beforeRecovery = hit(advanceEffectsUntil(battle, 1079));
    assert.equal(beforeRecovery.value.application.hpLoss, 100);
    const recovered = hit(advanceEffectsUntil(beforeRecovery.state, 1080));
    assert.equal(recovered.value.received.reason, "BLOCKED");
});

test("module X uses current max HP for shield healing and distinguishes blocked Sarkaz sources", () => {
    const fixture = setup({ module: { id: moduleX, level: 3 } }, [
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] }, classification: { type: "ENEMY", side: "ENEMY", filterTags: ["sarkaz"], rank: "NORMAL" } }),
        enemy(2, [5, 0], { classification: { type: "ENEMY", side: "ENEMY", filterTags: ["sarkaz"], rank: "NORMAL" } }),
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
        enemy(1, [0.6, 0], { blockable: { volume: 1, restrictions: [] }, classification: { type: "ENEMY", side: "ENEMY", filterTags: ["sarkaz"], rank: "NORMAL" } }),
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

test("S2 replaces normal recovery, heals before damage and hits its bound targets in UID order", () => {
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
    assert.notEqual(getUnit(started.state, 0).skill.activation, null);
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
                return { state, value: pending };
            },
        }));
    }
    battle = advanceAction(battle, started.value);
    assert.equal(getUnit(battle, 0).facing.direction, "LEFT");
    const amount = (baseAttack + 100) * 2.1;
    assert.deepEqual(hits, [1, 2]);
    approximate(getUnit(battle, 1).vitality.health.hp, beforeFirst - amount);
    approximate(getUnit(battle, 2).vitality.health.hp, beforeSecond - amount);
    assert.equal(getUnit(battle, 3).vitality.health.hp, 10000);
    approximate(getUnit(battle, 0).vitality.health.hp, 1000 + baseMaxHp * 0.05);
    assert.equal(getUnit(battle, 0).skill.sp.value, 0);
    assert.equal(getUnit(battle, 0).skill.activation, null);

    assert.equal(canMove(battle, getUnit(battle, 1)), false);
    const stunned = forHost(battle, ref(getUnit(battle, 1))).find(effect => effect.definition === stun);
    assert.equal(stunned.resistable, true);
    assert.deepEqual(stunned.expiration, { type: "DURATION", duration: 18, remaining: 18, rate: [] });
    const recovered = advanceEffectsUntil(battle, battle.tick + 18);
    assert.equal(canMove(recovered, getUnit(recovered, 1)), true);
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
    battle = advanceAction(special.state, special.value);
    const afterSkill = 10000 - baseAttack * 2.1;
    approximate(getUnit(battle, 1).vitality.health.hp, afterSkill);
    for (let tick = 6; tick <= 48; tick++) battle = advanceAction({ ...battle, tick }, pending.value);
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
    battle = advanceAction(special.state, special.value);
    approximate(getUnit(battle, 1).vitality.health.hp, 10000 - baseAttack * 2.1);
    assert.deepEqual(host.get(battle).range.tiles, []);
});

test("Mudrock rejects the unimplemented module Y instead of applying module X behavior", () => {
    assert.throws(() => resolve({ ...base, module: { id: "uniequip_003_mudrok", level: 3 } }, tables), /only module X/);
});

test("Mudrock resolves distinct S1 and S2 parameters and rejects the deferred S3", () => {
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
    assert.throws(() => build({ skillIndex: 2 }), /unsupported Mudrock skill skchr_mudrok_3/);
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
