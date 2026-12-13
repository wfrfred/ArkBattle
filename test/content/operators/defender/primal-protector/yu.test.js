// Contract: [Yu](../../../../../docs/content/operators/defender/primal-protector/yu.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { createOverlay } from "../../../../../dist/core/battle/battlefield.js";
import { acquire, calculateOffset } from "../../../../../dist/core/battle/blocking/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { bind, isolate, selfBind, teleportImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { cancelForUnit } from "../../../../../dist/core/unit/capability/action/index.js";
import { blockable, blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveRecoverySpeed as epRate } from "../../../../../dist/core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { pull, unbalance } from "../../../../../dist/core/unit/capability/shifting/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveRecoverySpeed as hpRate, setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { clementiaBlinkImmunity, shuBlinkImmunity, yuBlinkImmunity } from "../../../../../dist/content/common/effects/blink.js";
import { resolve } from "../../../../../dist/content/operators/defender/primal-protector/yu/parameters.js";
import { create } from "../../../../../dist/content/operators/defender/primal-protector/yu/unit.js";

function setup(skillIndex, level = null) {
    const module = level === null ? null : { id: "uniequip_002_yu", level };
    const config = resolve({ elite: 2, level: 90, potential: 1, trust: 100, skillIndex, skillLevel: 10, module }, tables);
    return placeOperator(battle([], { rngState: 1 }), create(config), [2, 1]);
}

const vulnerable = { elemental: elemental(enemyBursts), vitality: vitality(30000) };
const block = { blockable: { volume: 1, restrictions: [] } };
const health = (state, host) => host.get(state).vitality.health.hp;
const burn = (state, host) => 1000 - host.get(state).elemental.ep.BURN;
const attack = (state, host) => resolveAttack(state, host.get(state));
const cast = (state, host) => chargeAndRequest(state, host, 100);

function hit(state, source, victim, type = "ARTS", power = 100) {
    return damage(state, { source, target: victim, attackHit: null, attackType: "BUFF", parameters: parameters(power, type) });
}

function ally(state, position, hp = 1000) {
    return target(state, position, {
        side: { value: "ALLY" }, profession: { base: "CASTER", sub: "CORE_CASTER", extra: [] },
        layer: { type: "AIR" }, vitality: vitality(hp), elemental: elemental(enemyBursts),
    });
}

function injury(state, victim, power, type = "BURN") {
    return ep.deal(state, {
        source: null, target: victim, nature: "DAMAGE", attackType: "NONE", applyWay: "NONE",
        parameters: { type, power },
    }).state;
}

test("Hospitality bursts Burn before the same pulse's Arts damage and uses personal X3 amplification", () => {
    const host = setup(0, 3);
    const a = ally(host.state, [0, 1]);
    const b = ally(a.state, [1, 1]);
    const c = ally(b.state, [0, 2]);
    const victim = target(c.state, [2, 1], {
        ...block, ...vulnerable, vitality: vitality(30000, { resistance: attribute(50, 0, 100) }),
    });
    let state = acquire(victim.state, host.ref, victim.ref);
    const power = attack(state, host.ref);
    state = injury(state, victim.ref, 999);
    state = advanceTo(state, 14);
    near(burn(state, victim.ref), 999);
    state = step(state, []);
    const arts = state.events.find(event => event.type === "DAMAGE" && event.damageType === "ARTS");
    near(arts.amount, power * 0.4 * 0.7 * 1.14);
    near(hit(state, a.ref, victim.ref).value.received.amount, 70);
});

test("Each block owns its pulse clock and only the last release removes Shelter", () => {
    const host = setup(0);
    const a = target(host.state, [2.1, 1], { ...block, ...vulnerable });
    const b = target(advanceTo(acquire(a.state, host.ref, a.ref), 5), [2, 1.1], { ...block, ...vulnerable });
    let state = advanceTo(acquire(b.state, host.ref, b.ref), 15);
    const pulse = attack(state, host.ref) * 0.12;
    near(burn(state, a.ref), pulse);
    near(burn(state, b.ref), 0);
    state = update(blockable.release(state, a.ref), a.ref, setPosition([5, 1]));
    near(hit(state, a.ref, host.ref).value.received.amount, 67.5);
    state = advanceTo(state, 50);
    near(burn(state, a.ref), pulse);
    near(burn(state, b.ref), 2 * pulse);
    state = blockable.release(state, b.ref);
    near(hit(state, a.ref, host.ref).value.received.amount, 90);
});

test("S1 draws hostility while equipped and retaliates against the actual source even for blocked damage", () => {
    const host = setup(0);
    const a = target(host.state, [6, 1], vulnerable);
    const b = target(a.state, [7, 1], vulnerable);
    assert.equal(resolveTaunt(b.state, host.ref.get(b.state)), 1);
    let state = cast(b.state, host.ref);
    state = install(state, host.ref, blockOnce(100), effectInitial).state;
    const before = health(state, host.ref);
    state = hit(state, a.ref, host.ref, "TRUE", 500).state;
    near(health(state, host.ref), before);
    state = hit(state, b.ref, host.ref, "ARTS", 10).state;
    near(burn(state, a.ref), attack(state, host.ref) * 0.5);
    near(burn(state, b.ref), burn(state, a.ref));
});

function walker(state, position, extra = {}) {
    return target(state, position, {
        ...vulnerable, ...extra,
        locomotion: {
            speed: attribute(0.1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
    }, { locomotion: { mode: "WALK" } });
}

test("S2 selects on release, unblocks at the old position, then teleports to a corner only once", () => {
    const host = setup(1);
    const base = attack(host.state, host.ref);
    const guard = target(host.state, [4, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const opening = advanceTo(cast(guard.state, host.ref), 15);
    const other = walker(opening, [1, 0]);
    const victim = walker(other.state, [4, 1], block);
    let state = acquire(victim.state, guard.ref, victim.ref);
    state = update(state, victim.ref, setHook(blockable.released, {
        id: "test/release", priority: 0,
        invoke(state, { host }) {
            assert.deepEqual(host.get(state).position, [4, 1]);
            return { state, value: undefined };
        },
    }));
    state = step(state, []);
    near(30000 - health(state, victim.ref), base * 3.9);
    near(30000 - health(state, other.ref), base * 3.9);
    state = advanceTo(state, 19);
    assert.equal(victim.ref.get(state).blockable.relation.blocker, guard.ref);
    state = step(state, []);
    assert.equal(guard.ref.get(state).blocker.relations.length, 0);
    const [x, y] = victim.ref.get(state).position;
    for (const delta of [x - 2, y - 1]) assert.ok(Math.abs(delta) >= 0.3 && Math.abs(delta) <= 0.45);
    const late = walker(state, [3, 1]);
    state = advanceUntil(late.state, current => current.events.some(event =>
        event.type === "DAMAGE" && event.damageType === "ARTS" && event.amount > 2000), 60);
    state = advanceTo(state, state.tick + 5);
    near(health(state, late.ref), 30000);
    assert.deepEqual(late.ref.get(state).position, [3, 1]);
});

test("S2 rechecks the delayed target's immunities and current WALK path without rolling back the strike", () => {
    const host = setup(1);
    const victim = walker(host.state, [4, 1]);
    const struck = advanceTo(cast(victim.state, host.ref), 16);
    assert.ok(health(struck, victim.ref) < 30000);
    const moved = state => victim.ref.get(advanceTo(state, 20)).position[0] < 3;
    for (const immunity of [selfBind, teleportImmunity, shuBlinkImmunity, yuBlinkImmunity]) {
        assert.equal(moved(install(struck, victim.ref, immunity, effectInitial).state), false);
    }
    for (const effect of [bind, clementiaBlinkImmunity]) {
        assert.equal(moved(install(struck, victim.ref, effect, effectInitial).state), true);
    }
    const costly = cells => createOverlay(struck, "WALK", { cells, cost: 1000, denyPassage: false, denyDepartures: [] }).state;
    assert.equal(moved(costly([[4, 1]])), true);
    assert.equal(moved(costly([[3, 0], [3, 1], [3, 2]])), false);
});

test("S2 ends pulls present on landing but keeps velocity and a pull started by removal", () => {
    const host = setup(1);
    const source = target(host.state, [4, 1], {
        side: { value: "ALLY" }, shifter: { baseForceLevel: attribute(0) },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const victim = walker(source.state, [4, 1], {
        ...block,
        shiftable: {
            massLevel: attribute(0), restrictions: [],
            body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 0 },
        },
    });
    const ready = advanceTo(cast(acquire(victim.state, source.ref, victim.ref), host.ref), 19);
    const start = (state, position) => pull.apply(state, source.ref, victim.ref, {
        scope: source.ref, point: { type: "FIXED", position },
        forceLevel: 0, nearStop: [], brake: "ONCE",
    });
    const hooked = update(ready, victim.ref, setHook(blockable.released, {
        id: "test/release", priority: 0,
        invoke(state) {
            const linked = start(state, [6, 1]);
            state = unbalance.setVelocity(linked.state, linked.value.unbalance, [0.05, 0]);
            state = install(state, victim.ref, {
                id: "test/rebound", group: null, initialize: () => ({}),
                onEnd(state) {
                    const [x, y] = victim.ref.get(state).position;
                    assert.ok(x < 3);
                    return start(state, [x, y + 1]).state;
                },
            }, { ...effectInitial, scopes: [linked.value] }).state;
            return { state, value: undefined };
        },
    }));
    const moved = step(hooked, []);
    const [vx, vy] = victim.ref.get(moved).shiftable.unbalance.velocity;
    near(vx, 0.05);
    assert.ok(vy > 0);
});

test("S3 uses both current tiles for Arts cooperation independently of projectiles, starting after Begin", () => {
    const host = setup(2);
    const caster = ally(host.state, [2, 0]);
    const enemy = target(caster.state, [6, 2], vulnerable);
    const opening = advanceTo(cast(enemy.state, host.ref), 48);
    near(burn(hit(opening, caster.ref, enemy.ref).state, enemy.ref), 0);
    let state = step(opening, []);
    const amount = attack(state, host.ref) * 0.1;
    state = hit(state, caster.ref, enemy.ref).state;
    near(burn(state, enemy.ref), amount);
    state = hit(state, host.ref, enemy.ref).state;
    state = hit(state, null, enemy.ref).state;
    state = hit(state, caster.ref, enemy.ref, "PHYSICAL").state;
    state = update(state, caster.ref, setPosition([3, 0]));
    state = hit(state, caster.ref, enemy.ref).state;
    near(burn(state, enemy.ref), amount);
    state = update(state, enemy.ref, setPosition([2, 2]));
    state = hit(state, caster.ref, enemy.ref).state;
    near(burn(state, enemy.ref), 2 * amount);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(burn(hit(state, caster.ref, enemy.ref).state, enemy.ref), 2 * amount);
});

test("Interrupted S3 shares recipient-specific regeneration and X2 Burn amplification at distinct headcounts", () => {
    const host = setup(2, 2);
    const a = ally(host.state, [0, 0]);
    const victim = target(a.state, [6, 1], vulnerable);
    const opening = advanceTo(cast(victim.state, host.ref), 13);
    const interrupted = cancelForUnit(opening, host.ref, "INTERRUPTED");
    const active = install(interrupted, a.ref, isolate, effectInitial).state;
    near(hpRate(active, a.ref.get(active)), 0);
    const b = ally(active, [0, 1], 2000);
    let state = step(b.state, []);
    near(hpRate(state, a.ref.get(state)), 15);
    near(hpRate(state, b.ref.get(state)), 30);
    near(epRate(state, b.ref.get(state)), 0);
    const installed = state.tick;
    state = step(state, []);
    near(epRate(state, a.ref.get(state)), 15);
    near(epRate(state, b.ref.get(state)), 30);
    state = update(state, a.ref, setMaxHpContribution({
        id: "test/hp", group: null, value: [modifier({ addition: 1000 })],
    }));
    near(hpRate(state, a.ref.get(state)), 30);
    state = advanceTo(state, installed + 29);
    near(epRate(state, a.ref.get(state)), 15);
    state = step(state, []);
    near(epRate(state, a.ref.get(state)), 30);
    const other = target(state, [5, 2], vulnerable);
    state = injury(other.state, other.ref, 1000, "EROSION");
    state = injury(state, victim.ref, 1000);
    near(hit(state, a.ref, victim.ref).value.received.amount, 100);
    const c = ally(state, [0, 2]);
    const d = ally(c.state, [1, 0]);
    state = step(d.state, []);
    near(hit(state, a.ref, victim.ref).value.received.amount, 109);
    near(hit(state, a.ref, other.ref).value.received.amount, 100);
    const departed = remove(state, host.ref, { reason: "RETREAT" });
    near(hpRate(departed, b.ref.get(departed)), 0);
    near(hit(departed, a.ref, victim.ref).value.received.amount, 100);
    const fewer = step(remove(state, d.ref, { reason: "SCRIPT" }), []);
    near(hit(fewer, a.ref, victim.ref).value.received.amount, 100);
    near(epRate(fewer, b.ref.get(fewer)), 30);
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    near(hit(state, a.ref, victim.ref).value.received.amount, 100);
    near(hit(state, host.ref, victim.ref).value.received.amount, 109);
    near(epRate(state, b.ref.get(state)), 0);
});

function projectile(state, side, eliminatable, position) {
    const shot = projectiles.initialize(state, {
        definition: { id: "test/shot", eliminatable }, position, side, state: {},
    });
    return { state: projectiles.add(shot.state, shot.value), ref: shot.value.ref };
}

test("S3 rolls only on sampled entries of eliminatable enemy projectiles, without any damage event", () => {
    const host = setup(2);
    const active = advanceTo(cast(host.state, host.ref), 49);
    const friendly = projectile(active, "ALLY", true, [2.5, 1]);
    const immune = projectile(friendly.state, "ENEMY", false, [2.5, 0]);
    const shot = projectile(immune.state, "ENEMY", true, [2, 2]);
    const move = (state, x) => step(projectiles.update(state, shot.ref, { position: [x, 2] }), []);
    let state = move(shot.state, 3);
    assert.equal(state.execution.rngState, active.execution.rngState);
    state = move(state, 2.5);
    const firstRoll = state.execution.rngState;
    assert.notEqual(firstRoll, active.execution.rngState);
    state = advanceTo(state, state.tick + 4);
    assert.equal(state.execution.rngState, firstRoll);
    state = move(move(state, 2), 2.5);
    assert.equal(shot.ref.get(state), undefined);
    assert.ok(friendly.ref.get(state) && immune.ref.get(state));
});
