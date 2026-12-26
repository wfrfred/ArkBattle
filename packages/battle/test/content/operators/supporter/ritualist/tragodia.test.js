// Contract: [酒神](../../../../../../../docs/content/operators/supporter/ritualist/tragodia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";
import { isEncourageImmune } from "../../../../../dist/core/effects/attribute.js";
import { tables } from "../../../../helpers/tables.js";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import {
    target,
    placeOperator,
    advanceTo,
    chargeAndActivate,
    near,
} from "../../../../helpers/scenario.js";
import { actionCapability } from "../../../../helpers/actions.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { create as attack } from "../../../../../dist/content/common/actions/attack.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import {
    bindImmunity,
    isBound,
    isAttracted,
    isSluggish,
    palsyingImmunity,
    paralysisStacks,
} from "../../../../../dist/core/effects/abnormal/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { sameDeployment } from "../../../../../dist/core/unit/capability/classification/index.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import {
    reduceDuration,
    resolveBurstRecoverySpeed,
} from "../../../../../dist/core/unit/capability/elemental/index.js";
import { setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { setMaxHpContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { allowsRestrictions } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { resolve } from "../../../../../dist/content/operators/supporter/ritualist/tragodia/parameters.js";
import { create } from "../../../../../dist/content/operators/supporter/ritualist/tragodia/unit.js";

function setup(skillIndex, options = {}, state = battle()) {
    const params = resolve(
        {
            elite: 2,
            level: 90,
            trust: 100,
            potential: 1,
            module: null,
            skillIndex,
            skillLevel: 10,
            ...options,
        },
        tables,
    );
    return { ...placeOperator(state, create(params), [1, 1]), params };
}
const sturdy = { vitality: vitality(100000), elemental: elemental(enemyBursts) };
const captive = { ...sturdy, blockable: { volume: 2, restrictions: [] } };
const hp = (state, unit) => unit.get(state).vitality.health.hp;
const loss = (state, unit) => 1000 - unit.get(state).elemental.ep.NEURAL;
const injure = (state, enemy, power = 1000, source = null, type = "NEURAL") =>
    ep.deal(state, {
        source,
        target: enemy,
        attackType: "BUFF",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type, power },
    }).state;
const hit = (state, enemy, source) =>
    damage.deal(
        state,
        damage.createRequest({
            source,
            target: enemy,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "TRUE", attack: { power: 100 } },
        }),
    ).state;
const bonus = (addition) => ({ id: "bonus", group: null, value: [modifier({ addition })] });

test("S1 prefers a fresh target, applies its neural multiplier before both hits and splashes only EP", () => {
    const host = setup(0);
    const recovering = target(host.state, [2, 1], sturdy);
    const main = target(injure(recovering.state, recovering.ref), [3, 1], {
        ...sturdy,
        vitality: vitality(100000, { resistance: attribute(50) }),
    });
    const other = target(main.state, [4, 1], {
        ...sturdy,
        elemental: { ...sturdy.elemental, elementResistance: attribute(50) },
    });
    const atk = host.params.attributes.attack;
    const first = advanceTo(other.state, 16);
    assert.ok(isBound(first, main.ref));
    near(loss(first, main.ref), atk * 0.3 * 1.8);
    near(loss(first, other.ref), atk * 0.2 * 0.5);
    const changed = units.update(first, host.ref, setAttackContribution(bonus(100)));
    const second = advanceTo(changed, 28);
    near(loss(second, main.ref), (atk * 2 + 100) * 0.3 * 1.8);
    near(hp(second, main.ref), 100000 - (atk * 2 + 100) * 1.5 * 0.5);
    assert.equal(hp(second, other.ref), 100000);
});

test("bind immunity suppresses immobilization independently of the S1 neural modifier", () => {
    const host = setup(0);
    const enemy = target(host.state, [2, 1], sturdy);
    const state = advanceTo(
        effects.install(enemy.state, enemy.ref, bindImmunity, effectInitial).state,
        16,
    );
    assert.equal(isBound(state, enemy.ref), false);
    near(loss(state, enemy.ref), host.params.attributes.attack * 0.3 * 1.8);
});

test("T2 bursts before release and the standard paralysis gate spends one new layer", () => {
    const host = setup(1, { potential: 5, module: { id: "uniequip_002_phatm2", level: 3 } });
    const attackProgram = attack({
        id: "enemy",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: null,
        period: { type: "FIXED", ticks: 40 },
        timing: {
            type: "FIXED",
            durationTicks: 10,
            triggers: [{ type: "RELEASE", offsetTicks: 1 }],
        },
        select: (state, self) => ({ state, value: [self] }),
        output: () => assert.fail("interrupted attack"),
    });
    const enemy = target(host.state, [2, 1], {
        ...sturdy,
        action: actionCapability(attackProgram),
    });
    let state = effects.install(enemy.state, enemy.ref, palsyingImmunity, effectInitial).state;
    state = advanceTo(injure(state, enemy.ref, 910), 2);
    assert.equal(
        state.events.some((e) => e.type === "ACTION_RELEASED" && e.execution.host === enemy.ref),
        false,
    );
    assert.equal(paralysisStacks(state, enemy.ref), 2);
    assert.equal(resolveSpeed(enemy.ref.get(state)), 76);
    state = units.remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(resolveSpeed(enemy.ref.get(state)), 100);
});

function instinct(options = {}) {
    const host = setup(
        1,
        options,
        battle([], {
            deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
        }),
    );
    const charged = skills.modify(host.state, host.ref, 25, false).state;
    const state = advanceTo(charged, 12);
    const [card] = cards.all(state, player(state));
    assert.deepEqual(cards.directions(state, card.ref, [5, 1]), [null]);
    const deployed = cards.deploy(state, {
        card: card.ref,
        tilePosition: [5, 1],
        direction: null,
        quote: null,
    });
    const token = card.ref.get(deployed).units[0];
    assert.ok(token);
    return { ...host, state: deployed, card: card.ref, token };
}

test("S2 supplies one lowland device, cooldown starts at deployment and natural expiry restores stock", () => {
    const { state, card, token } = instinct();
    assert.equal(card.get(state).supply.cooldown, 750);
    assert.equal(token.get(state).targetable.category, "DEVICE");
    const end = advanceTo(state, state.tick + 307);
    assert.equal(token.get(end), undefined);
    assert.equal(card.get(end).supply.stock, 1);
    assert.equal(card.get(end).supply.cooldown, 443);
});

test("S2 locks targets and owner power at retreat, then skips only EP resistance outside the area", () => {
    const host = instinct({ module: { id: "uniequip_002_phatm2", level: 1 } });
    const enemy = target(host.state, [6, 1], {
        rank: { value: "ELITE" },
        ...sturdy,
        vitality: vitality(100000, { resistance: attribute(50) }),
        elemental: {
            ...sturdy.elemental,
            maxEp: attribute(5000),
            elementResistance: attribute(80),
        },
    });
    let state = units.update(enemy.state, host.ref, setAttackContribution(bonus(100)));
    state = units.remove(state, host.token, { reason: "RETREAT" });
    assert.ok(isSluggish(state, enemy.ref));
    state = units.update(state, enemy.ref, units.setPosition([7, 2]));
    const power = host.params.attributes.attack + 100;
    state = advanceTo(state, state.tick + 19);
    near(5000 - enemy.ref.get(state).elemental.ep.NEURAL, power * 0.25 * 2 * 1.18);
    near(hp(state, enemy.ref), 100000 - power * 1.5);
    state = advanceTo(state, host.state.tick + 182);
    const artsLoss = 100000 - hp(state, enemy.ref);
    assert.equal(isSluggish(state, enemy.ref), false);
    near(artsLoss, 12 * power * 1.5 * 0.5);
});

test("owner departure ends the actual device and supply without erasing its aftermath", () => {
    const host = instinct();
    const enemy = target(host.state, [5, 1], sturdy);
    let state = units.remove(enemy.state, host.ref, { reason: "DEATH", killer: null });
    assert.equal(host.token.get(state), undefined);
    assert.equal(cards.isListed(state, host.card.get(state)), false);
    state = advanceTo(state, state.tick + 4);
    near(loss(state, enemy.ref), host.params.attributes.attack * 0.25);
});

test("S3 marks persist outside range without resetting on repeated damage and end on any burst", () => {
    const host = setup(2);
    const enemy = target(host.state, [3, 1], sturdy);
    const skill = chargeAndActivate(enemy.state, host.ref, 40);
    let state = injure(skill.state, enemy.ref, 10, host.ref);
    state = units.update(state, enemy.ref, units.setPosition([7, 1]));
    state = injure(advanceTo(state, 2), enemy.ref, 10, host.ref);
    state = advanceTo(state, 4);
    near(loss(state, enemy.ref), 20 + host.params.attributes.attack * 2.25 * 0.1);
    state = injure(state, enemy.ref, 1000, null, "BURN");
    state = advanceTo(reduceDuration(state, enemy.ref, 1000), 34);
    near(loss(state, enemy.ref), 0);
});

test("S3 captures on foreign neural bursts, only captives can hit, and refresh rebuilds at real max HP", () => {
    const host = setup(2);
    const first = target(host.state, [3, 1], captive);
    const active = chargeAndActivate(first.state, host.ref, 40);
    let state = injure(active.state, first.ref);
    const cage = blocking.blockerOf(state, first.ref);
    assert.ok(cage);
    assert.ok(isEncourageImmune(state, cage));
    near(resolveBurstRecoverySpeed(state, first.ref.get(state)), 1.5);
    const newcomer = target(state, [3, 1], { ...captive, layer: { type: "AIR" } });
    state = blocking.advance(newcomer.state);
    assert.equal(blocking.blockerOf(state, newcomer.ref), undefined);
    assert.ok(allowsRestrictions(state, first.ref.get(state))(cage.get(state)));
    for (const outside of [newcomer.ref, host.ref]) {
        assert.equal(allowsRestrictions(state, outside.get(state))(cage.get(state)), false);
        state = hit(state, cage, outside);
    }
    assert.equal(hp(state, cage), 3);
    state = units.update(state, cage, setMaxHpContribution(bonus(2)));
    state = hit(state, cage, first.ref);
    state = heal(state, {
        source: host.ref,
        target: cage,
        parameters: { power: 50, multiplier: 1 },
    }).state;
    assert.equal(hp(state, cage), 4);
    const old = first.ref.get(state).blockable.relation;
    state = injure(state, newcomer.ref);
    assert.notEqual(old, first.ref.get(state).blockable.relation);
    assert.equal(blocking.blockerOf(state, newcomer.ref), cage);
    assert.equal(hp(state, cage), 5);
    assert.equal(blocking.usedCapacity(state, cage), 4);
    state = units.remove(state, host.ref, { reason: "DEATH", killer: null });
    assert.equal(cage.get(state), undefined);
});

test("opening S3 creates missing cages, retrigger cancels their expiry without healing existing cages", () => {
    const host = setup(2);
    const enemy = target(host.state, [3, 1], captive);
    const active = chargeAndActivate(injure(enemy.state, enemy.ref), host.ref, 40);
    const cage = blocking.blockerOf(active.state, enemy.ref);
    assert.ok(sameDeployment(cage.get(active.state), host.ref.get(active.state)));
    const ended = skills.finish(hit(active.state, cage, enemy.ref), active.value);
    const again = chargeAndActivate(advanceTo(ended, 5), host.ref, 40);
    assert.equal(hp(again.state, cage), 2);
    assert.equal(blocking.blockerOf(again.state, enemy.ref), cage);
    const end = skills.finish(again.state, again.value);
    const pastFirstDeadline = advanceTo(end, 901);
    assert.ok(cage.get(pastFirstDeadline));
    assert.equal(cage.get(advanceTo(pastFirstDeadline, 906)), undefined);
});

function traveller(state, rank) {
    const position = [6, 1];
    return target(
        state,
        position,
        {
            ...sturdy,
            rank: { value: rank },
            route: { alwaysCheckCurrentPoint: true },
            locomotion: {
                speed: attribute(1 / 30),
                halfBodyWidth: 0,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
            },
        },
        {
            locomotion: { mode: "WALK" },
            route: {
                plan: {
                    startPosition: position,
                    destination: { type: "MOVE", position: [7, 1] },
                    checkpoints: [],
                },
                offset: [0, 0],
            },
        },
    );
}

test("S2 reserves four cumulative attractions, prioritizes bosses and detonates on approach", () => {
    const host = instinct();
    let state = host.state;
    const refs = [];
    for (const rank of ["NORMAL", "NORMAL", "NORMAL", "NORMAL", "BOSS"]) {
        const enemy = traveller(state, rank);
        refs.push(enemy.ref);
        state = enemy.state;
    }
    state = advanceTo(state, state.tick + 4);
    const marked = refs.filter((unit) => isAttracted(state, unit));
    assert.equal(marked.length, 4);
    assert.ok(marked.includes(refs[4]));
    state = units.remove(state, marked[0], { reason: "EXIT" });
    state = advanceTo(state, state.tick + 4);
    assert.equal(refs.filter((unit) => isAttracted(state, unit)).length, 3);
    state = advanceTo(state, state.tick + 30);
    assert.equal(host.token.get(state), undefined);
    assert.ok(isSluggish(state, refs[4]));
    assert.equal(isAttracted(state, refs[4]), false);
});

test("automatic cages ignore lowland deployment and blocking rules but respect occupation and highland", () => {
    const host = setup(2);
    let state = chargeAndActivate(host.state, host.ref, 40).state;
    const tile = [3, 1];
    state = updateTile(state, tile, {
        ...getTile(state.battlefield.map, tile).state,
        allowsBlocking: false,
        placement: "NONE",
        passability: "FLY_ONLY",
    });
    const pit = target(state, tile, captive);
    state = injure(pit.state, pit.ref);
    assert.ok(blocking.blockerOf(state, pit.ref));
    const high = [2, 1];
    state = updateTile(state, high, {
        ...getTile(state.battlefield.map, high).state,
        elevation: "HIGHLAND",
    });
    for (const position of [high, [1, 1]]) {
        const enemy = target(state, position, captive);
        state = injure(enemy.state, enemy.ref);
        assert.equal(blocking.blockerOf(state, enemy.ref), undefined);
    }
});

test("S3 opening splashes from an existing burst then the new mode attacks the unbroken target at 0.2 s", () => {
    const host = setup(2);
    const center = target(host.state, [3, 1], captive);
    const next = target(injure(center.state, center.ref, 1000, null, "NECROSIS"), [4, 1], sturdy);
    const active = chargeAndActivate(next.state, host.ref, 40);
    const power = host.params.attributes.attack * 2.25;
    near(loss(active.state, next.ref), power * 0.2);
    assert.equal(blocking.blockerOf(active.state, center.ref), undefined);
    const first = advanceTo(active.state, 7);
    near(hp(first, next.ref), 100000 - power);
    near(loss(first, next.ref), power * (0.2 + 0.1 + 0.3));
    const ended = skills.finish(first, active.value);
    const away = units.update(ended, next.ref, units.setPosition([7, 1]));
    near(loss(advanceTo(away, 40), next.ref), loss(first, next.ref));
});
