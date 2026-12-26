// Contract: [Muelsyse](../../../../../../../docs/content/operators/vanguard/tactician/muelsyse.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle, emptyDeployment, account, player } from "../../../../helpers/battle.js";
import { attribute, elemental, vitality } from "../../../../helpers/attribute.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { release } from "../../../../../dist/core/battle/blocking/index.js";
import { dp, retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { isBound, isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { undead } from "../../../../../dist/core/effects/protection/index.js";
import { all, compose, remove } from "../../../../../dist/core/unit/index.js";
import { resolveBaseInterval, resolveSpeed, setSpeedContribution } from "../../../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveDefense, resolveResistance } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { initialChange } from "../../../../../dist/content/operators/common/card.js";
import * as astgenne from "../../../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import { resolve as caster } from "../../../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import * as roseSalt from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/unit.js";
import { resolve as medic } from "../../../../../dist/content/operators/medic/multi-target-medic/rose-salt/parameters.js";
import * as melantha from "../../../../../dist/content/operators/guard/dreadnought/melantha/unit.js";
import { resolve as guard } from "../../../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/vanguard/tactician/muelsyse/parameters.js";
import { createRosterEffects } from "../../../../../dist/content/operators/vanguard/tactician/muelsyse/talent.js";
import * as muelsyse from "../../../../../dist/content/operators/vanguard/tactician/muelsyse/unit.js";
import { request, deploy } from "./scenario.js";

const profile = { elite: 2, level: 80, potential: 1, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const ranged = caster(profile, tables);
const melee = guard({ ...profile, elite: 1, level: 55, skillIndex: 0, skillLevel: 7 }, tables);
const center = [4, 1];
const card = (unit, p) => ({ unitDefinition: unit.create(p), definition: unit.createCard(p) });

function setup(skillIndex, module = null, donor = card(astgenne, ranged)) {
    const p = resolve({ ...profile, skillIndex, module }, tables);
    const initial = battle([], {
        initialCards: [card(muelsyse, p), donor, card(melantha, melee), card(astgenne, ranged)],
        rosterEffects: createRosterEffects(p),
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 85 } },
    });
    const [ownerCard, rangedCard, guardCard, other] = cards.all(initial, player(initial)).map(cards.ref);
    const owner = deploy(initial, ownerCard, [2, 1], "RIGHT");
    const token = cards.all(owner.state, player(owner.state)).find(item => item.unitDefinition.id === tokenId);
    const main = deploy(owner.state, token.ref, center);
    return { initial, state: main.state, main: main.value, owner: owner.value, ownerCard, rangedCard, guardCard, other, p };
}

function copy(state, main, donor, direction = "RIGHT") {
    const opened = chargeAndRequest(state, main, 100);
    const result = cards.deploy(opened, request(donor, center, direction));
    assert.equal(main.get(result).skill.activation, null);
    return result;
}

function activate(state, owner) {
    const requested = chargeAndRequest(state, owner, 100);
    return advanceUntil(requested, current => owner.get(current).skill.activation !== null, 8);
}

function clones(state) {
    return all(state).filter(unit => unit.definition.id === tokenId && !unit.definition.rallyPoint).toArray();
}

function hit(state, source, target, power, type = "TRUE") {
    return damage(state, { source, target, parameters: parameters(power, type), attackHit: null }).state;
}

test("Rhine's first discount is spent once and Y3 grants SP to the copied Card only", () => {
    let { initial, state, ownerCard, main, owner, rangedCard, other, p } = setup(0, { id: "uniequip_003_mlyss", level: 3 });
    assert.equal(cards.dp.resolveCost(initial, rangedCard.get(initial)), ranged.attributes.cost - 3);
    assert.equal(account(state).dp.balance, 85 - (p.attributes.cost - 3));
    assert.equal(cards.dp.resolveCost(state, rangedCard.get(state)), ranged.attributes.cost - 2);
    assert.equal(cards.dp.resolveCost(state, ownerCard.get(state)), p.attributes.cost - 2);
    state = copy(state, main, rangedCard);
    assert.equal(owner.get(state).skill.sp.value, p.skill.sp.initial + 10);
    const sameName = deploy(state, other, [0, 0], "RIGHT");
    const match = deploy(sameName.state, rangedCard, [1, 0], "LEFT");
    assert.equal(sameName.value.get(match.state).skill.sp.value, ranged.skill.sp.initial);
    assert.equal(match.value.get(match.state).skill.sp.value, ranged.skill.sp.initial + 10);
});

test("copy selects only the owner's cards while S3 refreshes adjacent Flows across deployments", () => {
    const p = resolve({ ...profile, skillIndex: 2 }, tables);
    const roster = {
        ...emptyDeployment,
        dp: { ...emptyDeployment.dp, initial: 85 },
        initialCards: [card(muelsyse, p), card(astgenne, ranged)],
        initialEffects: createRosterEffects(p),
        initialUnits: [],
    };
    const initial = battle([], { deployments: [{ ...roster, id: "a" }, { ...roster, id: "b" }] });
    const [a, b] = initial.deployments.keys();
    function place(state, deployment, row) {
        const [ownerCard, donor] = cards.all(state, deployment).map(cards.ref);
        const owner = deploy(state, ownerCard, [2, row], "RIGHT");
        const token = cards.all(owner.state, deployment).find(item => item.unitDefinition.id === tokenId);
        const flow = deploy(owner.state, token.ref, [4, row]);
        return { state: flow.state, owner: owner.value, donor, flow: flow.value };
    }

    const left = place(initial, a, 1);
    const right = place(left.state, b, 2);
    const opened = chargeAndRequest(right.state, left.flow, 100);
    assert.equal(cards.canDeploy(opened, request(right.donor, center, "RIGHT")), false);
    const copied = cards.deploy(opened, request(left.donor, center, "RIGHT"));
    const injured = hit(copied, null, right.flow, 100);
    const active = activate(injured, left.owner);
    assert.equal(right.flow.get(active).vitality.health.hp, right.flow.get(copied).vitality.health.hp);
});

test("a cooling card supplies its effective panel and direction without consuming deployment resources", () => {
    let { state, main, rangedCard } = setup(0);
    const first = deploy(state, rangedCard, [0, 1], "RIGHT");
    state = retreat(first.state, first.value);
    state = dp.modify(state, player(state), -account(state).dp.balance);
    const bonus = { id: "test/panel", group: null, value: [modifier({ addition: 50 })] };
    state = cards.setHook(state, rangedCard, cards.unitInitHooks, initialChange("test/panel",
        compose(setAttackContribution(bonus), setSpeedContribution(bonus))));
    const opened = chargeAndRequest(state, main, 5);
    assert.equal(cards.supply.isReady(rangedCard.get(opened)), false);
    assert.deepEqual(cards.positions(opened, rangedCard), [center]);
    assert.equal(cards.canDeploy(opened, request(rangedCard, center)), false);
    state = cards.deploy(opened, request(rangedCard, center, "LEFT"));
    const unit = main.get(state);
    const { maxHp, attack, defense, resistance, baseAttackTime, blockCapacity } = ranged.attributes;
    near(unit.vitality.health.hp, maxHp * 0.9);
    near(resolveAttack(state, unit), (attack + 50) * 0.9);
    near(resolveDefense(state, unit), defense * 0.9);
    near(resolveResistance(state, unit), resistance * 0.9);
    assert.equal(blocker.resolveCapacity(unit.definition.blocker, unit.blocker), blockCapacity);
    near(resolveBaseInterval(unit), baseAttackTime * 30);
    assert.equal(resolveSpeed(unit), 100);
    assert.equal(unit.occupancy.direction, "LEFT");
    assert.equal(unit.facing.direction, "LEFT");
    assert.equal(unit.skill.activation, null);
    for (const key of ["supply", "dp", "units"]) assert.deepEqual(rangedCard.get(state)[key], rangedCard.get(opened)[key]);
    for (const key of ["history", "dp", "slot"]) assert.deepEqual(account(state)[key], account(opened)[key]);
    const enemy = target(state, [1, 1], { layer: { type: "AIR" }, vitality: vitality(10000, { defense: attribute(1000) }) });
    state = advanceUntil(enemy.state, current => enemy.ref.get(current).vitality.health.hp < 10000, 70);
    near(enemy.ref.get(state).vitality.health.hp, 10000 - (attack + 50) * 0.9);
});

test("Flowing Shape copies the donor's phase range without RIN-X's extension", () => {
    const salt = medic({ ...profile, module: { id: "uniequip_002_rosesa", level: 1 } }, tables);
    const { state, main, rangedCard } = setup(0, null, card(roseSalt, salt));
    const copied = copy(state, main, rangedCard);
    const outside = target(copied, [7, 1]);
    const inside = target(outside.state, [6, 1]);
    const after = advanceTo(inside.state, 70);
    assert.equal(outside.ref.get(after).vitality.health.hp, 10000);
    assert.ok(inside.ref.get(after).vitality.health.hp < 10000);
});

test("STOP, expiry and owner activation close the copy window, S1 buffs the pair and pays 13 installments", () => {
    let { state, main, owner, rangedCard } = setup(0);
    state = chargeAndRequest(state, main, 5);
    state = skills.operate(state, main.get(state).skill.activation.ref, "STOP").state;
    assert.equal(main.get(state).skill.sp.value, 0);
    assert.equal(cards.resolveDeployment(rangedCard.get(state)), cards.standardDeployment);
    state = chargeAndRequest(state, main, 100);
    state = advanceTo(state, 601);
    assert.equal(main.get(state).skill.activation, null);
    assert.equal(cards.resolveDeployment(rangedCard.get(state)), cards.standardDeployment);
    state = chargeAndRequest(state, main, 100);
    const balance = account(state).dp.balance;
    const base = resolveAttack(state, main.get(state));
    state = chargeAndRequest(state, owner, 100);
    const start = state.tick;
    assert.equal(main.get(state).skill.activation, null);
    assert.equal(cards.resolveDeployment(rangedCard.get(state)), cards.standardDeployment);
    assert.equal(resolveSpeed(owner.get(state)), 150);
    near(resolveAttack(state, main.get(state)), base * 1.5);
    state = skills.modify(state, main, 100, true).state;
    assert.equal(skills.request(state, main.get(state).skill.ref).value, false);
    state = advanceTo(state, start + 36);
    assert.equal(account(state).dp.balance, balance + 1);
    state = advanceTo(state, start + 451);
    assert.equal(account(state).dp.balance, balance + 13);
    near(resolveAttack(state, main.get(state)), base);
});

test("X3 melee keeps theft through point recovery, receives S2 shelter and regeneration, and resets on recopy", () => {
    let { state, main, owner, guardCard, rangedCard, p } = setup(1, { id: "uniequip_002_mlyss", level: 3 });
    assert.equal(main.get(state).skill.sp.value, 100);
    state = copy(state, main, guardCard);
    const victim = target(state, [5, 1], { vitality: vitality(100000, { defense: attribute(100) }), offense: { attack: attribute(150) } });
    state = advanceUntil(victim.state, current => resolveDefense(current, victim.ref.get(current)) === 90, 60);
    near(resolveAttack(state, main.get(state)), melee.attributes.attack * (1 + melee.talentBonus) + 10);
    assert.equal(resolveAttack(state, victim.ref.get(state)), 140);
    const point = retreat(state, main);
    state = advanceTo(point, point.tick + p.flow.refresh - 30);
    assert.equal(main.get(state).skill.sp.value, 0);
    state = activate(state, owner);
    state = advanceTo(state, point.tick + p.flow.refresh + 1);
    assert.equal(main.get(state).skill.sp.value, 0);
    near(resolveAttack(state, main.get(state)), melee.attributes.attack * (1 + melee.talentBonus) * 1.5 + 10);
    const hp = main.get(state).vitality.health.hp;
    const power = 400 + resolveDefense(state, main.get(state));
    state = hit(state, victim.ref, main, power, "PHYSICAL");
    near(main.get(state).vitality.health.hp, hp - 300);
    state = step(state, []);
    near(main.get(state).vitality.health.hp, hp - 300 + hp * 0.05 / 30);
    state = skills.cancel(state, owner.get(state).skill.activation.ref);
    state = copy(state, main, rangedCard);
    near(resolveAttack(state, main.get(state)), ranged.attributes.attack);
    near(resolveDefense(state, victim.ref.get(state)), 100);
});

test("S2 counts each random cast, splits forward, and the clone keeps the unbuffed snapshot after recopy", () => {
    let { state, main, owner, guardCard, rangedCard } = setup(1);
    state = activate(copy(state, main, rangedCard), owner);
    const enemy = target(state, [6, 1], { vitality: vitality(100000) });
    state = advanceUntil(enemy.state, current => clones(current).length > 0, 310);
    const [clone] = clones(state);
    assert.deepEqual(clone.occupancy.tile, [5, 1]);
    assert.equal(clone.skill, undefined);
    near(resolveAttack(state, clone), ranged.attributes.attack * 0.9 * 1.5);
    state = skills.cancel(state, owner.get(state).skill.activation.ref);
    state = copy(state, main, guardCard);
    near(resolveAttack(state, clone.ref.get(state)), ranged.attributes.attack * 0.9);
    state = retreat(state, owner);
    assert.equal(main.get(state), undefined);
    assert.equal(clone.ref.get(state), undefined);
});

test("a failed tenth cast spends the split even if a neighboring tile opens next round", () => {
    let { state, main, owner, rangedCard } = setup(1);
    const wall = melantha.create(melee);
    for (const tile of [[3, 1], [4, 0], [4, 2]]) state = placeOperator(state, wall, tile).state;
    const front = placeOperator(state, wall, [5, 1]);
    const opened = chargeAndRequest(front.state, main, 5);
    state = step(opened, [{ type: "DEPLOY_UNIT", ref: rangedCard, tilePosition: center, direction: "RIGHT" }]);
    state = activate(state, owner);
    const enemy = target(state, [6, 1], { vitality: vitality(100000) });
    state = advanceTo(enemy.state, state.tick + 315);
    assert.equal(clones(state).length, 0);
    state = remove(state, front.ref, { reason: "SCRIPT" });
    state = advanceTo(state, state.tick + 75);
    assert.equal(clones(state).length, 0);
    state = advanceUntil(state, current => clones(current).length > 0, 550);
    assert.deepEqual(clones(state)[0].occupancy.tile, [5, 1]);
});

test("S3 pulls toward the melee copy and holds stuns only while blocking", () => {
    let { state, main, owner, guardCard } = setup(2);
    state = copy(state, main, guardCard);
    const enemy = target(state, center, { blockable: { volume: 1, restrictions: [] }, vitality: vitality(100000) });
    const neighbor = target(enemy.state, [5, 1], {
        vitality: vitality(100000),
        locomotion: { speed: attribute(1), halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
        shiftable: {
            massLevel: attribute(0), restrictions: [],
            body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 1 },
        },
    }, { locomotion: { mode: "WALK" } });
    state = activate(step(neighbor.state, []), owner);
    assert.equal(isStunned(state, enemy.ref), true);
    state = release(state, main.get(state).blocker.relations);
    assert.equal(isStunned(state, enemy.ref), false);
    state = advanceUntil(state, current => neighbor.ref.get(current).position[0] < 5, 70);
    assert.equal(isStunned(state, enemy.ref), true);
    state = skills.cancel(state, owner.get(state).skill.activation.ref);
    assert.equal(isStunned(state, enemy.ref), false);
});

test("S3 binds on cast, restores the center, renews the same four clones and leaves a dormant point alone", () => {
    let { state, main, owner, rangedCard } = setup(2);
    state = copy(state, main, rangedCard);
    state = activate(hit(state, null, main, 100), owner);
    assert.equal(clones(state).length, 4);
    const full = main.get(state).vitality.health.hp;
    near(full, ranged.attributes.maxHp * 0.9);
    const clone = clones(state).find(unit => unit.occupancy.tile[0] === 5).ref;
    const enemy = target(state, [7, 1], { vitality: vitality(100000) });
    state = advanceUntil(enemy.state, current => isBound(current, enemy.ref), 60);
    state = skills.cancel(state, owner.get(state).skill.activation.ref);
    state = advanceTo(state, 300);
    state = activate(hit(state, null, clone, 100), owner);
    const refreshed = owner.get(state).skill.activation.startedAtTick;
    near(clone.get(state).vitality.health.hp, full);
    state = skills.cancel(state, owner.get(state).skill.activation.ref);
    state = retreat(state, main);
    state = activate(state, owner);
    assert.equal(main.get(state).targetable.category, "DEVICE");
    state = advanceTo(state, refreshed + 750);
    assert.ok(clone.get(state));
    state = step(state, []);
    assert.equal(clone.get(state), undefined);
});

test("TAC-D uses uncancelled HP damage before EP resistance and reacts once to third-party erosion in overlapping ranges", () => {
    let { state, main, owner, rangedCard } = setup(2, { id: "uniequip_004_mlyss", level: 3 });
    state = copy(state, main, rangedCard);
    const enemy = target(state, center, {
        vitality: vitality(50000),
        elemental: { ...elemental(enemyBursts), elementResistance: attribute(25) },
    });
    const victim = enemy.ref;
    state = install(enemy.state, victim, blockOnce(), effectInitial).state;
    state = hit(state, owner, victim, 500);
    assert.equal(victim.get(state).elemental.ep.EROSION, 1000);
    state = hit(state, main, victim, 500);
    assert.equal(victim.get(state).elemental.ep.EROSION, 955);
    state = hit(state, owner, victim, 500);
    assert.equal(victim.get(state).elemental.ep.EROSION, 910);
    const hp = victim.get(state).vitality.health.hp;
    state = ep.deal(state, {
        source: null, target: victim, attackType: "NONE", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "EROSION", power: 1500 },
    }).state;
    assert.equal(main.get(state).skill.sp.value, 80);
    near(victim.get(state).vitality.health.hp, hp - 5000 - resolveAttack(state, owner.get(state)) * 4);
});

test("TAC-D computes erosion from the full hit even when the target survives at one HP", () => {
    const { state, owner } = setup(0, { id: "uniequip_004_mlyss", level: 1 });
    const enemy = target(state, center, { vitality: vitality(100), elemental: elemental(enemyBursts) });
    const protectedState = install(enemy.state, enemy.ref, undead, effectInitial).state;
    const victim = enemy.ref.get(hit(protectedState, owner, enemy.ref, 500));
    assert.equal(victim.vitality.health.hp, 1);
    assert.equal(victim.elemental.ep.EROSION, 940);
});
