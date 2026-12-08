// Contract: docs/architecture/content.md; deployment.md; effects.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create, createCard } from "../../../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import { isMachineShield } from "../../../../../dist/content/operators/supporter/artificer/roberta/summons/machine/effect.js";
import { resolve, tokenId } from "../../../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { calculateDamage, applyDamage } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { advance as advanceDeck } from "../../../../../dist/core/battle/deployment/deck/operations.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as vitality from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { damage, parameters } from "../../../../helpers/vitality.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 5, trust: 100, skillIndex: 1, skillLevel: 10, module: null };
const module = { id: "uniequip_002_robrta", level: 3 };

function deploy(state, card, tile, direction = "RIGHT") {
    const result = cards.deploy(state, { card, tilePosition: tile, direction, quote: null, restrictions: [] });
    assert.ok(result.value);
    return result;
}

function setup(config = {}) {
    const p = resolve({ ...base, ...config }, tables);
    const initial = battle([], {
        initialCards: [{
            definition: createCard(p),
            unitDefinition: create(p),
        }],
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: null }, slot: { limit: 1 } },
    });
    const ownerCard = [...cards.all(initial)][0].ref;
    const { state, value: owner } = deploy(initial, ownerCard, [1, 0]);
    const machineCard = cards.all(state).find(card => card.unitDefinition.id === tokenId).ref;
    return { p, state, owner, ownerCard, machineCard };
}

function advanceEffects(state, ticks) {
    for (let i = 0; i < ticks; ++i) state = effects.advance({ ...state, tick: state.tick + 1 });
    return state;
}

test("Roberta token talent uses the owner's potential and token module parts; stock and active limit are distinct", () => {
    const machine = (overrides) => resolve({ ...base, ...overrides }, tables).machine;
    const e0 = machine({ elite: 0, level: 45, skillIndex: 0, skillLevel: 4 });
    assert.deepEqual([e0.initialStock, e0.stockLimit, e0.charges, e0.durationTicks, e0.defense], [2, 3, 1, 450, 0.13]);
    const e1 = machine({ elite: 1, level: 60, skillLevel: 7, potential: 1 });
    assert.deepEqual([e1.initialStock, e1.activeLimit, e1.charges, e1.durationTicks, e1.defense], [3, 3, 1, 750, 0.2]);
    assert.equal(machine({}).defense, 0.33);
    for (const [level, ratio] of [[1, 0.33], [2, 0.39], [3, 0.43]]) {
        const upgraded = machine({ module: { ...module, level } });
        assert.deepEqual([upgraded.initialStock, upgraded.stockLimit, upgraded.activeLimit, upgraded.attributes.cost, upgraded.charges, upgraded.defense], [3, 4, 3, 3, 2, ratio]);
    }
});

test("Roberta module supply uses selected stage token attributes without double-applying trait cnt", () => {
    const battle = structuredClone(tables.battleEquipment[module.id]);
    const selected = battle.phases.find(phase => phase.equipLevel === 2);
    selected.tokenAttributeBlackboard[tokenId] = [
        { key: "cost", value: -1, valueStr: null },
        { key: "max_deck_stack_cnt", value: 2, valueStr: null },
    ];
    const source = { ...tables, battleEquipment: { ...tables.battleEquipment, [module.id]: battle } };
    const machine = level => resolve({ ...base, module: { ...module, level } }, source).machine;
    assert.deepEqual([machine(1).attributes.cost, machine(1).stockLimit], [3, 4]);
    assert.deepEqual([machine(2).attributes.cost, machine(2).stockLimit], [4, 5]);
    assert.deepEqual([machine(3).attributes.cost, machine(3).stockLimit], [3, 4]);
    assert.deepEqual([machine(2).initialStock, machine(2).activeLimit], [3, 3]);
});

test("Roberta machine projects only the attributes consumed by its unit and card", () => {
    for (const selectedModule of [null, module]) {
        const { p, state: initial, machineCard } = setup({ module: selectedModule });
        assert.deepEqual(p.machine.attributes, {
            maxHp: 100, defense: 0, resistance: 0, recoverySpeed: 0, taunt: 0,
            cost: selectedModule === null ? 5 : 3, redeployTime: 15,
        });
        const attributes = p.machine.attributes;
        assert.equal(cards.dp.resolveCost(initial, machineCard.get(initial)), attributes.cost);
        const { state, value: machine } = deploy(initial, machineCard, [0, 0]);
        const self = machine.get(state);
        assert.equal(vitality.resolveMaxHp(self.definition.vitality, self.vitality), attributes.maxHp);
        assert.equal(vitality.resolveDefense(state, self), attributes.defense);
        assert.equal(vitality.resolveResistance(state, self), attributes.resistance);
        assert.equal(vitality.resolveRecoverySpeed(state, self), attributes.recoverySpeed);
        assert.equal(resolveTaunt(state, self), attributes.taunt);
        assert.equal(machineCard.get(state).supply.cooldown, attributes.redeployTime * 30);
    }
});

test("machine deploys without consuming an operator slot, grants independent defense and two consumable shield charges", () => {
    const { p, state: initial, owner, machineCard } = setup({ module });
    const { state: deployed, value: machine } = deploy(initial, machineCard, [0, 0]);
    let state = deployed;
    assert.equal(machineCard.get(state).supply.stock, 2);
    assert.equal(machine.get(state).definition.profession.base, "TOKEN");
    assert.equal(machine.get(state).targetable.category, "DEVICE");
    assert.equal(cards.dp.resolveCost(state, machineCard.get(state)), 3);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.43);
    const strike = (target) => damage(state, { source: null, target, parameters: parameters(200, "TRUE") });
    for (let i = 0; i < 2; ++i) {
        const blocked = strike(owner);
        assert.equal(blocked.value.received.reason, "BLOCKED");
        state = blocked.state;
    }
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.43);
    const hit = strike(owner);
    assert.equal(hit.value.application.hpLoss, 200);
    state = hit.state;
    assert.equal(strike(machine).value.type, "REJECTED");
    state = advanceEffects(state, p.machine.durationTicks);
    assert.equal(machine.get(state), undefined);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense);
    assert.equal(machineCard.get(state).units.length, 0);
});

test("manually retreating a machine never refunds DP and removes its remaining shield and defense", () => {
    for (const selectedModule of [null, module]) {
        const { p, state: initial, owner, machineCard } = setup({ module: selectedModule });
        const { state: deployed, value: machine } = deploy(initial, machineCard, [0, 0]);
        assert.equal(initial.deployment.dp.balance - deployed.deployment.dp.balance, p.machine.attributes.cost);
        assert.equal(vitality.resolveDefense(deployed, owner.get(deployed)), p.attributes.defense * (1 + p.machine.defense));

        const hit = damage(deployed, { source: null, target: owner, parameters: parameters(100, "TRUE") });
        assert.equal(hit.value.received.reason, "BLOCKED");
        const before = hit.state;
        const state = retreat(before, machine);

        assert.equal(state.deployment.dp.balance, before.deployment.dp.balance);
        assert.equal(machine.get(state), undefined);
        assert.equal(machineCard.get(state).supply.stock, machineCard.get(before).supply.stock);
        assert.equal(machineCard.get(state).units.length, 0);
        assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense);
        assert.equal(damage(state, { source: null, target: owner, parameters: parameters(100, "TRUE") }).value.application.hpLoss, 100);
    }
});

test("machine shield inventory is untouched by forbidden blocks, HP loss and direct adjustments", () => {
    const { state: initial, owner, machineCard } = setup();
    const { state: deployed, value: machine } = deploy(initial, machineCard, [0, 0]);
    const request = { source: null, killer: null, target: owner, attackType: "NORMAL", applyWay: "NONE",
        nature: "DAMAGE", hitRecovery: true, parameters: parameters(100, "TRUE") };
    const forbidden = applyDamage(request, calculateDamage(deployed, request, null), {
        exclude: [], forbidden: new Set(["BLOCKED"]),
    });
    assert.equal(forbidden.value.application.hpLoss, 100);
    const loss = damage(forbidden.state, { ...request, nature: "LOSS" });
    assert.equal(loss.value.application.hpLoss, 100);
    const adjusted = applyAdjustment(loss.state, { source: null, killer: null, target: owner, delta: -10 });
    const charges = state => effects.forHost(state, machine)
        .find(effect => effect.definition.id === "roberta/machine-aura").state.charges;
    assert.equal(charges(adjusted.state), 2);
    const first = damage(adjusted.state, request);
    assert.equal(first.value.received.reason, "BLOCKED");
    assert.equal(charges(first.state), 1);
    const second = damage(first.state, request);
    assert.equal(second.value.received.reason, "BLOCKED");
    assert.equal(charges(second.state), 0);
});

test("two machines compete for shield activity without sharing inventory, and disappear together when owner leaves", () => {
    const { p, state: initial, owner, machineCard, ownerCard } = setup();
    const first = deploy(initial, machineCard, [0, 0]);
    let state = first.state;
    state = clearMachineCooldown(state, machineCard);
    const second = deploy(state, machineCard, [2, 0], "LEFT");
    state = second.state;
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.33);
    const shieldActivity = () => effects.forHost(state, owner).filter(isMachineShield)
        .map(effect => [effect.source, effect.lifecycle]).toArray();
    const inventory = () => [first.value, second.value].map(machine => effects.forHost(state, machine)
        .find(effect => effect.definition.id === "roberta/machine-aura").state.charges);
    const overlapping = [[first.value, "ACTIVE"], [second.value, "INACTIVE"]];
    const handedOff = [[second.value, "ACTIVE"]];
    assert.deepEqual(shieldActivity(), overlapping);
    assert.deepEqual(inventory(), [2, 2]);
    for (const [remaining, activity] of [
        [[1, 2], overlapping],
        [[0, 2], handedOff],
        [[0, 1], handedOff],
        [[0, 0], []],
    ]) {
        const hit = damage(state, { source: null, target: owner, parameters: parameters(100, "TRUE") });
        assert.equal(hit.value.received.reason, "BLOCKED");
        state = hit.state;
        assert.deepEqual(inventory(), remaining);
        assert.deepEqual(shieldActivity(), activity);
    }
    const unshielded = damage(state, { source: null, target: owner, parameters: parameters(100, "TRUE") });
    assert.equal(unshielded.value.application.hpLoss, 100);
    state = unshielded.state;
    state = remove(state, owner, { reason: "RETREAT" });
    assert.equal(first.value.get(state), undefined);
    assert.equal(second.value.get(state), undefined);
    assert.equal(machineCard.get(state).supply.stock, 0);
    assert.equal(cards.canDeploy(state, { card: machineCard, tilePosition: [1, 0], direction: "RIGHT", restrictions: [], quote: null }), false);
    state = clearMachineCooldown(state, ownerCard);
    const redeploy = deploy(state, ownerCard, [1, 0]);
    assert.equal([...cards.all(redeploy.state)].filter(c => c.unitDefinition.id === tokenId).length, 1);
    assert.equal(machineCard.get(redeploy.state).supply.stock, 3);
});

test("S1 adds attack and defense; S2 forbids new attacks, grants block and only recharges at a normal finish", () => {
    const first = setup({ skillIndex: 0 });
    let state = skill.modify(first.state, first.owner, 100, false).state;
    state = skill.activate(state, skill.ref(first.owner.get(state).skill), null).state;
    assert.equal(resolveAttack(state, first.owner.get(state)), first.p.attributes.attack * (1 + first.p.skill.attack));
    assert.equal(vitality.resolveDefense(state, first.owner.get(state)), first.p.attributes.defense * (1 + first.p.skill.defense));
    const second = setup({ module });
    state = skill.modify(second.state, second.owner, 100, false).state;
    state = skill.activate(state, skill.ref(second.owner.get(state).skill), null).state;
    const unit = second.owner.get(state);
    assert.equal(resolveCapacity(unit.definition.blocker, unit.blocker), second.p.attributes.blockCapacity + 1);
    const attack = unit.definition.action.definitions[0];
    assert.ok(unit.action.restrictions.some(entry => !entry.value.allows(state, { self: unit, definition: attack })));
    assert.equal(second.machineCard.get(state).supply.stock, 3);
    state = skill.advance({ ...state, tick: state.tick + second.p.skill.durationTicks }, second.owner);
    assert.equal(second.machineCard.get(state).supply.stock, 4);
    const after = second.owner.get(state);
    assert.equal(resolveCapacity(after.definition.blocker, after.blocker), second.p.attributes.blockCapacity);
    assert.ok(after.action.restrictions.every(entry => entry.value.allows(state, { self: after, definition: attack })));

    const interrupted = setup({ module });
    const normal = actions.ref(interrupted.owner.get(interrupted.state).action.actions.get("normal-attack"));
    state = actions.resetCooldown(interrupted.state, normal);
    assert.ok(normal.get(state).cooldown.readyAtTick > state.tick);
    state = skill.modify(state, interrupted.owner, 100, false).state;
    state = skill.activate(state, skill.ref(interrupted.owner.get(state).skill), null).state;
    assert.equal(normal.get(state).cooldown.readyAtTick, state.tick);
    state = skill.cancel(state, skill.ref(interrupted.owner.get(state).skill.activation));
    assert.equal(interrupted.machineCard.get(state).supply.stock, 3);
    assert.equal(resolveCapacity(interrupted.owner.get(state).definition.blocker, interrupted.owner.get(state).blocker), interrupted.p.attributes.blockCapacity);
});

function clearMachineCooldown(state, ref) {
    for (let i = ref.get(state).supply.cooldown; i > 0; --i) state = advanceDeck(state);
    return state;
}

test("the same machine retains its remaining shield charges when the protected occupant changes", () => {
    let { state, owner, machineCard, p } = setup();
    const other = spawn(state, create(p), [4, 0], { occupancy: { tile: [4, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } });
    state = other.state;
    const placed = deploy(state, machineCard, [3, 0]);
    state = placed.state;
    const hit = damage(state, { source: null, target: other.ref, parameters: parameters(50, "TRUE") });
    assert.equal(hit.value.received.reason, "BLOCKED");
    state = remove(hit.state, other.ref, { reason: "RETREAT" });
    const trap = spawn(state, {
        ...create(p), profession: { base: "TRAP", sub: null, extra: [] },
    }, [4, 0], { occupancy: { tile: [4, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } });
    state = advanceEffects(trap.state, 1);
    assert.equal(vitality.resolveDefense(state, trap.ref.get(state)), p.attributes.defense);
    state = remove(state, trap.ref, { reason: "RETREAT" });
    const replacement = spawn(state, {
        ...create(p), profession: { base: "TOKEN", sub: null, extra: [] },
    }, [4, 0], { occupancy: { tile: [4, 0], direction: "RIGHT" }, facing: { direction: "RIGHT" } });
    state = advanceEffects(replacement.state, 1);
    assert.equal(vitality.resolveDefense(state, replacement.ref.get(state)), p.attributes.defense * 1.33);
    const blocked = damage(state, { source: null, target: replacement.ref, parameters: parameters(50, "TRUE") });
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(damage(blocked.state, { source: null, target: replacement.ref, parameters: parameters(50, "TRUE") }).value.application.hpLoss, 50);
    assert.ok(owner.get(state));
    assert.ok(placed.value.get(state));
});

test("an absent machine loses contact and reappearing restores only its remaining protection", () => {
    const { p, state: initial, owner, machineCard } = setup();
    const { state: placed, ref: machine } = spawn(initial, {
        ...machineCard.get(initial).unitDefinition, presence: {},
    }, [0, 0], { occupancy: { tile: [0, 0], direction: "RIGHT" } });
    const strike = state => damage(state, { source: null, target: owner, parameters: parameters(50, "TRUE") });
    assert.equal(vitality.resolveDefense(placed, owner.get(placed)), p.attributes.defense * 1.33);
    const first = strike(placed);
    assert.equal(first.value.received.reason, "BLOCKED");

    let state = advanceEffects(update(first.state, machine, disappear()), 1);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense);
    const unprotected = strike(state);
    assert.equal(unprotected.value.application.hpLoss, 50);
    state = advanceEffects(update(unprotected.state, machine, appear([0, 0])), 1);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.33);
    const blocked = strike(state);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(strike(blocked.state).value.application.hpLoss, 50);
});

test("temporarily disabling a machine aura ends contact without resetting shield inventory", () => {
    const { p, state: initial, owner, machineCard } = setup();
    const { state: deployed, value: machine } = deploy(initial, machineCard, [0, 0]);
    const aura = effects.ref(effects.forHost(deployed, machine).find(effect => effect.definition.id === "roberta/machine-aura"));
    const strike = state => damage(state, { source: null, target: owner, parameters: parameters(50, "TRUE") });
    const first = strike(deployed);
    assert.equal(first.value.received.reason, "BLOCKED");

    let state = effects.setEnabled(first.state, aura, false);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense);
    const unprotected = strike(advanceEffects(state, 1));
    assert.equal(unprotected.value.application.hpLoss, 50);
    state = effects.setEnabled(unprotected.state, aura, true);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.33);
    const blocked = strike(state);
    assert.equal(blocked.value.received.reason, "BLOCKED");
    assert.equal(strike(blocked.state).value.application.hpLoss, 50);
});

test("machine does not repair independently removed or rejected child effects during the same contact", () => {
    const { p, state: initial, owner, machineCard } = setup();
    let state = effects.setAdmissionRestriction(initial, owner, {
        id: "reject-shield", group: null, value: {
            allows: (_state, context) => context.definition.id !== "roberta/machine-shield",
        },
    });
    const { state: deployed, value: machine } = deploy(state, machineCard, [0, 0]);
    const aura = effects.ref(effects.forHost(deployed, machine).find(effect => effect.definition.id === "roberta/machine-aura"));
    const defense = effects.ref(effects.forHost(deployed, owner).find(effect => effect.definition.id === "roberta/machine-defense"));
    const strike = current => damage(current, { source: null, target: owner, parameters: parameters(50, "TRUE") });
    assert.equal(vitality.resolveDefense(deployed, owner.get(deployed)), p.attributes.defense * 1.33);
    const rejected = strike(deployed);
    assert.equal(rejected.value.application.hpLoss, 50);
    state = effects.remove(rejected.state, defense);
    state = effects.removeAdmissionRestriction(state, owner, "reject-shield");
    state = advanceEffects(state, 3);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense);
    const unprotected = strike(state);
    assert.equal(unprotected.value.application.hpLoss, 50);

    state = effects.setEnabled(unprotected.state, aura, false);
    state = effects.setEnabled(state, aura, true);
    assert.equal(vitality.resolveDefense(state, owner.get(state)), p.attributes.defense * 1.33);
    for (let i = 0; i < 2; ++i) {
        const blocked = strike(state);
        assert.equal(blocked.value.received.reason, "BLOCKED");
        state = blocked.state;
    }
    assert.equal(strike(state).value.application.hpLoss, 50);
});

test("Roberta owner and machine select their own talent keys rather than the first resolved talent", () => {
    const characters = { ...tables.characters };
    for (const id of ["char_484_robrta", tokenId]) {
        const character = structuredClone(characters[id]);
        const unrelated = structuredClone(character.talents[0]);
        for (const candidate of unrelated.candidates) {
            candidate.prefabKey = "2";
            candidate.blackboard = [];
        }
        character.talents.unshift(unrelated);
        characters[id] = character;
    }
    const source = { ...tables, characters };
    assert.deepEqual(resolve(base, source), resolve(base, tables));
});
