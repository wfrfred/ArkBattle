// Contract: [terrain](../../../../docs/architecture/terrain.md).
import { attribute, vitality as vitalityDefinition } from "../helpers/attribute.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../dist/core/battle/blocking/index.js";
import { blocker } from "../../dist/core/unit/capability/blocking/index.js";
import { Hooks } from "../../dist/core/hook.js";
import * as terrain from "../../dist/content/terrain/definition.js";
import { createTerrainEffect } from "../../dist/content/terrain/controller.js";
import { createDeepseaEffect, createInfectionEffect, createMireEffect } from "../../dist/content/terrain/effects.js";
import { flip, yang } from "../../dist/content/terrain/yin-yang.js";
import * as effects from "../../dist/core/effect/index.js";
import * as units from "../../dist/core/unit/index.js";
import * as hpDamage from "../../dist/core/battle/resource/hp/damage/index.js";
import * as hpDecrease from "../../dist/core/battle/resource/hp/decrease.js";
import { create as createTile } from "../../dist/core/battlefield/map/tile.js";
import { get as getTile } from "../../dist/core/battlefield/map/map.js";
import { Tiles } from "../../dist/core/battlefield/map/tiles.js";
import { create as createMap } from "../../dist/core/battlefield/map/map.js";
import { update } from "../../dist/core/unit/operations.js";
import { initialize, initialUnit, initialEffect, step } from "../../dist/core/battle/index.js";
import { updateTile } from "../../dist/core/battle/battlefield.js";
import { actionCapability } from "../helpers/actions.js";
import { ref as executionRef, finish } from "../../dist/core/unit/capability/action/index.js";
import { resolve } from "../../dist/core/unit/attribute.js";
import { resolveAttack } from "../../dist/core/unit/capability/offense/index.js";
import { resolveSpeed } from "../../dist/core/unit/capability/action/timing.js";
import { damage } from "../../dist/core/battle/targeting/index.js";
import * as presence from "../../dist/core/unit/capability/presence/index.js";
import { setContribution } from "../../dist/core/unit/capability/layer/index.js";
import { shiftable, unbalance } from "../../dist/core/unit/capability/shifting/index.js";
import { create as createModifier } from "../../dist/core/common/modifier.js";
import { battleEffectInitial, effectInitial } from "../helpers/effect.js";
import { emptyDeployment } from "../helpers/battle.js";

const infectionParams = (damage = 80) => ({
    damage, attackBonusRatio: 0.2, attackSpeedBonus: 20, durationTicks: 65,
});
const mireParams = {
    stackIntervalTicks: 30, massThreshold: 3, attackSpeedPerStack: -0.05,
    moveSpeedRatioPerStack: -0.05, maxStacks: 10,
};
const deepseaParams = { damage: 40, attackSpeedModifier: -0.6, moveSpeedMultiplier: 0.6 };

test("terrain controller IDs are stable and distinct from hosted effect IDs", () => {
    const controllers = [
        [terrain.infection, "terrain/infection/controller"],
        [terrain.mire, "terrain/mire/controller"],
        [terrain.deepsea, "terrain/deepsea/controller"],
        [terrain.smog, "terrain/smog/controller"],
        [terrain.hole, "terrain/hole/controller"],
    ];
    for (const [definition, id] of controllers) {
        assert.equal(createTerrainEffect(definition, null).id, id);
        assert.equal(createTerrainEffect(definition, [0]).id, id);
    }
    const hostedIds = [
        createInfectionEffect(infectionParams()).id,
        createMireEffect(mireParams).id,
        createDeepseaEffect(deepseaParams).id,
    ];
    const ids = [...controllers.map(([, id]) => id), ...hostedIds];
    assert.equal(new Set(ids).size, ids.length);
});

const combat = {
    vitality: vitalityDefinition(1000),
    offense: { attack: attribute(100) },
    action: { ...actionCapability({
        id: "primary", normalAttack: false, applyWay: "NONE", period: { type: "ATTACK_SPEED" },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: null }),
        onTick: (state, source, self) => finish(state, executionRef(self)),
    }), interval: attribute(30) },
};
const unit = (column, fields = {}) => ({
    definition: { id: "terrain-unit", hooks: Hooks.empty(), presence: {}, ...fields },
    position: [column, 0], hooks: Hooks.empty(), initial: fields.locomotion ? { locomotion: { mode: "WALK" } } : {},
});

function setup(terrains, placements, definitions) {
    const initial = {
        elevation: "LOWLAND", placement: "ALL", passability: "ALL",
        walkCost: 1, allowsBlocking: true, siteCondition: null, collision: null,
    };
    const tiles = terrains.reduce(
        (tiles, terrain) => tiles.add(createTile({ terrain, initial })), Tiles.empty(),
    );
    const controllers = definitions.map(definition => createTerrainEffect(definition, null));
    const battle = initialize({
        map: createMap(1, terrains.length, tiles, [], []),
        initialEffects: controllers.map(definition => initialEffect({ definition, ...battleEffectInitial })),
        lifePoints: { balance: 0, temporary: 0 },
        initialUnits: placements.map(initialUnit),
        schedule: { waves: [], branches: {} }, moveMultiplier: 1, pushMultiplier: 0.5,
        deployments: [{ id: "player", ...emptyDeployment, initialCards: [], initialUnits: [], initialEffects: [] }],
        rngState: 7,
    });
    return {
        battle,
        controller: effects.ref(effects.all(battle).find(self => self.definition === controllers[0])),
    };
}

const current = (battle, id = 0) => units.all(battle).find(self => self.ref.id === id);
const attackSpeed = (battle, id = 0) => {
    const source = current(battle, id);
    return resolveSpeed(source);
};
const move = (battle, id, column) =>
    update(battle, units.ref(current(battle, id)), presence.appear([column, 0]));
function until(battle, tick) {
    while (battle.tick < tick) battle = step(battle, []);
    return battle;
}

test("yin-yang follows individual tiles and a switch reverses only an existing enemy mark", () => {
    const field = terrain.yinYang.create({ yang: true, same: 0.6, different: 1.4 });
    const gate = terrain.yinYangSwitch.create({});
    const actor = {
        ...combat, layer: { type: "GROUND" },
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
    };
    const enemy = { ...actor, side: { value: "ENEMY" } };
    const { battle } = setup([field, field, gate, gate], [
        unit(0, { ...actor, side: { value: "ALLY" } }), unit(2, enemy), unit(3, enemy),
    ], [terrain.yinYang, terrain.yinYangSwitch]);
    const source = units.ref(current(battle));
    const marked = units.ref(current(battle, 1));
    const plain = units.ref(current(battle, 2));
    const placed = effects.install(battle, marked, yang, effectInitial).state;
    const first = step(flip(placed, [1, 0]), []);
    function hit(state, target) {
        const dealt = hpDamage.deal(state, hpDamage.createRequest({
            source, target, attackHit: null, applyWay: "NONE",
            parameters: { type: "PHYSICAL", attack: { power: 100 } },
        }));
        return target.get(dealt.state).vitality.health.hp;
    }
    assert.equal(hit(first, marked), 860);
    assert.equal(hit(first, plain), 900);
    const second = step(move(first, 0, 1), []);
    assert.equal(hit(second, marked), 940);
    assert.equal(hit(step(move(second, 1, 3), []), marked), 860);
});

test("after denied admission mire retries in place, but infection waits for a new tile", () => {
    const ore = terrain.infection.create(infectionParams());
    const configured = setup([ore, ore, terrain.mire.create(mireParams)], [
        unit(0, combat), unit(2, combat),
    ], [terrain.infection, terrain.mire]);
    const hosts = [0, 1].map(id => units.ref(current(configured.battle, id)));
    const deny = { id: "deny-terrain", group: null, value: { allows: () => false } };
    let battle = configured.battle;
    for (const host of hosts) battle = effects.setAdmissionRestriction(battle, host, deny);
    battle = step(battle, []);
    for (const host of hosts) battle = effects.removeAdmissionRestriction(battle, host, deny.id);
    battle = step(battle, []);
    assert.equal(attackSpeed(battle, 1), 100);
    battle = step(battle, []);
    assert.deepEqual([0, 1].map(id => attackSpeed(battle, id)), [100, 95]);
    battle = step(move(battle, 0, 1), []);
    assert.equal(attackSpeed(battle), 120);
});

test("HP-06: infection keeps its entry clocks and ordinary reception while excluding HIT SP recovery", () => {
    const resource = {
        id: "terrain-hit-recovery", initialize: state => ({ state, value: {} }), activation: null,
        sp: { initial: 0, capacity: 5, recovery: { type: "HIT", amount: 1 }, recoverySpeed: attribute(0), recoveryMultiplier: attribute(1) },
    };
    const receptions = [];
    const applications = [];
    const first = terrain.infection.create({ ...infectionParams(80), durationTicks: 120 });
    const configured = setup([
        first, first,
        terrain.infection.create({
            damage: 75, attackBonusRatio: 0.3, attackSpeedBonus: 30, durationTicks: 50,
        }),
        terrain.normal.create({}),
    ], [unit(0, {
        ...combat,
        skill: { definition: resource },
        hooks: Hooks.empty().set(hpDamage.targetApplied, {
            id: "observe-environment-application",
            priority: 0,
            invoke(state, { request, application }) {
                assert.equal(request.nature, "ENVIRONMENT");
                applications.push(application.hpLoss);
                return { state, value: undefined };
            },
        }),
    })], [terrain.infection]);
    let battle = update(configured.battle, units.ref(current(configured.battle)),
        units.setHook(hpDecrease.receiving, {
            id: "observe-environment-reception",
            priority: 0,
            invoke(state, { type, request }, pending) {
                assert.equal(type, "DAMAGE");
                assert.equal(request.nature, "ENVIRONMENT");
                assert.equal(request.hitRecovery, false);
                receptions.push(pending.amount);
                return { state, value: pending };
            },
        }));
    battle = step(battle, []);
    assert.equal(resolveAttack(battle, current(battle)), 120);
    assert.equal(attackSpeed(battle), 120);
    battle = step(move(until(battle, 11), 0, 1), []);
    battle = step(move(battle, 0, 3), []);
    battle = until(battle, 30);
    assert.equal(current(battle).vitality.health.hp, 1000);
    battle = step(battle, []);
    assert.equal(current(battle).vitality.health.hp, 920);
    battle = step(move(until(battle, 35), 0, 2), []);
    assert.equal(resolveAttack(battle, current(battle)), 130);
    assert.equal(attackSpeed(battle), 130);
    const host = units.ref(current(battle));
    const infections = state => effects.forHost(state, host).filter(effect => effect.definition.id === "terrain/infection");
    const currentContact = effects.ref(infections(battle).find(effect => effect.lifecycle === "ACTIVE"));
    const clearedOld = effects.clear(battle, host, effect => effects.ref(effect) === currentContact);
    assert.deepEqual(infections(step(clearedOld, [])).map(effects.ref).toArray(), [currentContact]);

    battle = until(battle, 66);
    assert.equal(current(battle).vitality.health.hp, 845);
    battle = until(battle, 100);
    assert.equal(resolveAttack(battle, current(battle)), 120);
    assert.equal(current(battle).vitality.health.hp, 845);
    battle = effects.setEnabled(battle, configured.controller, false);
    battle = until(battle, 112);
    assert.equal(current(battle).vitality.health.hp, 765);
    battle = effects.remove(battle, configured.controller);
    battle = until(battle, 122);
    assert.equal(resolveAttack(battle, current(battle)), 120);
    battle = until(battle, 132);
    assert.equal(current(battle).vitality.health.hp, 765);
    assert.equal(resolveAttack(battle, current(battle)), 100);
    assert.equal(attackSpeed(battle), 100);
    assert.deepEqual(receptions, [80, 75, 80]);
    assert.deepEqual(applications, [80, 75, 80]);
    assert.equal(current(battle).skill.sp.value, 0);
});

test("mire preserves its stacking clock across adjacent tiles and uses effective mass for double stacks", () => {
    const patch = terrain.mire.create(mireParams);
    const enemy = {
        ...combat,
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(2),
            restrictions: [],
            body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0 }, mass: 1, frictionFactor: 1 },
        },
    };
    const configured = setup([patch, patch, terrain.normal.create({})], [
        unit(2, enemy),
        unit(2, enemy),
    ], [terrain.mire]);
    let battle = update(configured.battle, units.ref(current(configured.battle)), shiftable.setMassLevelContribution({
        id: "extra-weight", group: null, value: [createModifier({ addition: 1 })],
    }));
    battle = step(battle, []);
    battle = step(move(move(battle, 0, 0), 1, 0), []);
    assert.deepEqual([0, 1].map(id => attackSpeed(battle, id)), [100, 100]);
    battle = step(battle, []);
    assert.deepEqual([0, 1].map(id => attackSpeed(battle, id)), [90, 95]);
    const mire = effects.ref(effects.forHost(battle, units.ref(current(battle))).find(
        effect => effect.definition.id === "terrain/mire",
    ));
    battle = effects.setEnabled(battle, mire, false);
    assert.equal(attackSpeed(battle), 100);
    battle = effects.setEnabled(battle, mire, true);
    assert.equal(attackSpeed(battle), 90);
    battle = until(move(battle, 0, 1), 32);
    assert.equal(attackSpeed(battle), 90);
    assert.ok(mire.get(battle));
    battle = step(battle, []);
    assert.deepEqual([0, 1].map(id => attackSpeed(battle, id)), [80, 90]);
    battle = step(battle, []);
    battle = step(move(battle, 0, 2), []);
    assert.equal(attackSpeed(battle), 100);
    assert.equal(mire.get(battle), undefined);
    battle = step(move(battle, 0, 0), []);
    assert.equal(attackSpeed(battle), 100);
    battle = step(battle, []);
    assert.equal(attackSpeed(battle), 90);
});

test("mire replaces the effect on a parameter change and revokes it when disabled", () => {
    const configured = setup([
        terrain.mire.create(mireParams),
        terrain.mire.create({ ...mireParams, attackSpeedPerStack: -0.2 }),
    ], [unit(0, combat)], [terrain.mire]);
    let battle = until(configured.battle, 2);
    assert.equal(attackSpeed(battle), 95);
    battle = step(move(battle, 0, 1), []);
    assert.equal(attackSpeed(battle), 100);
    battle = step(battle, []);
    assert.equal(attackSpeed(battle), 80);
    battle = effects.setEnabled(battle, configured.controller, false);
    assert.equal(attackSpeed(battle), 100);
});

test("clearing a terrain effect renews the contact next tick, but purification does not", () => {
    const patch = terrain.mire.create(mireParams);
    const configured = setup([patch, patch, terrain.normal.create({})], [unit(0, combat)], [terrain.mire]);
    const host = units.ref(current(configured.battle));
    const mire = battle => effects.forHost(battle, host).find(effect => effect.definition.id === "terrain/mire");
    let battle = until(configured.battle, 32);
    const first = effects.ref(mire(battle));
    assert.equal(attackSpeed(battle), 90);

    battle = effects.clear(battle, host);
    assert.equal(mire(battle), undefined);
    assert.equal(attackSpeed(battle), 100);
    battle = step(battle, []);
    const renewed = effects.ref(mire(battle));
    assert.notEqual(renewed, first);
    assert.equal(attackSpeed(battle), 100);
    battle = step(battle, []);
    assert.equal(attackSpeed(battle), 95);

    battle = effects.remove(battle, renewed, "PURIFIED");
    battle = step(battle, []);
    battle = step(move(battle, 0, 1), []);
    assert.equal(mire(battle), undefined);
    battle = step(move(battle, 0, 2), []);
    battle = step(move(battle, 0, 1), []);
    assert.ok(mire(battle));
});

test("deepsea checks contact every tick while damage keeps its one-second cycle", () => {
    const configured = setup([terrain.normal.create({}), terrain.deepsea.create(deepseaParams)], [
        unit(0, {
            ...combat,
            side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
            layer: { type: "GROUND" },
        }),
    ], [terrain.deepsea]);
    const hp = battle => current(battle).vitality.health.hp;
    let battle = step(configured.battle, []);
    battle = step(move(battle, 0, 1), []);
    assert.equal(attackSpeed(battle), 40);
    assert.equal(hp(battle), 1000);
    battle = step(battle, []);
    assert.equal(hp(battle), 960);
    battle = until(battle, 32);
    assert.equal(hp(battle), 960);
    battle = step(battle, []);
    assert.equal(hp(battle), 920);
    battle = step(move(battle, 0, 0), []);
    assert.equal(attackSpeed(battle), 100);
    battle = step(move(battle, 0, 1), []);
    assert.equal(attackSpeed(battle), 40);
    assert.equal(hp(battle), 920);
    battle = step(battle, []);
    assert.equal(hp(battle), 880);
    battle = step(battle, []);
    battle = step(update(battle, units.ref(current(battle)), setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "AIR" })), []);
    assert.equal(attackSpeed(battle), 100);
    battle = until(battle, 67);
    assert.equal(hp(battle), 880);
});

test("deepsea and holes affect ground enemies, including a unit pushed into a hole", () => {
    const natures = [];
    const configured = setup([terrain.deepsea.create(deepseaParams), terrain.hole.create({})], [
        unit(0, { ...combat, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] }, layer: { type: "GROUND" },
            locomotion: { speed: attribute(1), halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
            shiftable: {
                massLevel: attribute(0),
                restrictions: [],
                body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 1 },
            },
            hooks: Hooks.empty().set(hpDecrease.receiving, {
                id: "observe-deepsea-nature",
                priority: 0,
                invoke(state, { type, request }, pending) {
                    assert.equal(type, "DAMAGE");
                    natures.push(request.nature);
                    return { state, value: pending };
                },
            }),
        }),
        unit(0, { ...combat, side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] }, layer: { type: "GROUND" } }),
        unit(0, { ...combat, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] }, layer: { type: "AIR" } }),
    ], [terrain.deepsea, terrain.hole]);
    let battle = until(configured.battle, 2);
    assert.deepEqual(natures, ["DAMAGE"]);
    assert.deepEqual([0, 1, 2].map(id => current(battle, id).vitality.health.hp), [960, 1000, 1000]);
    assert.deepEqual([0, 1, 2].map(id => attackSpeed(battle, id)), [40, 100, 100]);
    const hole = getTile(battle.battlefield.map, [1, 0]);
    battle = updateTile(battle, [1, 0], { ...hole.state, passability: "FLY_ONLY" });
    battle = unbalance.applyImpulse(battle, units.ref(current(battle, 0)), [30, 0]).state;
    for (const id of [1, 2]) battle = move(battle, id, 1);
    battle = until(battle, battle.tick + 2);
    assert.equal(current(battle, 0), undefined);
    assert.ok(current(battle, 1));
    assert.ok(current(battle, 2));
    battle = update(battle, units.ref(current(battle, 2)), setContribution({ id: "test/layer", group: { id: "layer", priority: 0 }, value: "GROUND" }));
    battle = step(battle, []);
    assert.equal(current(battle, 2), undefined);
});

test("smog keeps allied ground and airborne units invisible through blocking until they leave", () => {
    const configured = setup([terrain.smog.create({}), terrain.normal.create({})], [
        unit(0, { vitality: combat.vitality, side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] }, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] },
            blocker: { calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 0.7 }, restrictions: [] } }),
        unit(0, { side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] }, layer: { type: "GROUND" }, blockable: { volume: 1, restrictions: [] } }),
        unit(0, { vitality: combat.vitality, side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] }, tags: { groups: [], filters: [] },
            layer: { type: "AIR" }, targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] } }),
        unit(0, { vitality: combat.vitality, side: { value: "ALLY" }, profession: { base: "TRAP", sub: null, extra: [] }, tags: { groups: [], filters: [] },
            targetable: { category: "DEVICE", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] } }),
    ], [terrain.smog]);
    let battle = step(configured.battle, []);
    const visible = (state, id = 0) => damage(current(state, 1))(state)(current(state, id));
    assert.equal(current(battle, 1).blockable.relation.blocker.id, 0);
    assert.equal(visible(battle), false);
    assert.equal(visible(battle, 2), false);
    assert.equal(visible(battle, 3), true);
    battle = step(battle, []);
    assert.equal(visible(battle), false);
    battle = step(move(battle, 1, 1), []);
    assert.equal(current(battle, 1).blockable.relation, null);
    assert.equal(visible(battle), false);
    battle = step(move(battle, 0, 1), []);
    assert.equal(visible(battle), true);
    assert.equal(visible(battle, 2), false);
});

test("grassland reveals only the blocked enemy and restores stealth on release until exit", () => {
    const targetable = { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0, -2, 2), restrictions: [] };
    const actor = { vitality: combat.vitality, targetable, tags: { groups: [], filters: [] } };
    const { battle: initial } = setup([terrain.grassland.create({}), terrain.normal.create({})], [
        unit(1, { ...actor, side: { value: "ALLY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] },
            blocker: { calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 0.7 }, restrictions: [] } }),
        unit(0, { ...actor, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, layer: { type: "GROUND" },
            blockable: { volume: 1, restrictions: [] } }),
    ], [terrain.grassland]);
    const visible = (state, id) => damage(current(state, 1 - id))(state)(current(state, id));
    let battle = step(initial, []);
    assert.equal(visible(battle, 1), false);
    battle = step(move(battle, 0, 0), []);
    assert.equal(visible(battle, 0), false);
    assert.equal(visible(battle, 1), true);
    battle = step(move(battle, 0, 1), []);
    assert.equal(visible(battle, 1), false);
    assert.equal(visible(battle, 0), true);
    battle = step(move(battle, 1, 1), []);
    assert.equal(visible(battle, 1), true);
});

test("speedup survives exit and re-entry without stacking, then renews after a clear", () => {
    const speedup = terrain.speedup.create({ attackSpeedBonus: 25, moveSpeedMultiplier: 1.5 });
    const enemy = {
        ...combat, side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        locomotion: { speed: attribute(1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    };
    const { battle: initial } = setup([speedup, terrain.normal.create({})], [
        unit(0, { ...combat, side: { value: "ALLY" }, tags: { groups: [], filters: [] },
            profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] } }),
        unit(0, { ...enemy, layer: { type: "GROUND" } }),
        unit(0, { ...enemy, layer: { type: "AIR" } }),
    ], [terrain.speedup]);
    function speed(battle, id) {
        const self = current(battle, id);
        return resolve(self.definition.locomotion.speed, self.locomotion.speed, battle, self);
    }
    let battle = step(initial, []);
    assert.equal(attackSpeed(battle, 1), 100);
    assert.equal(speed(battle, 2), 1);
    for (const col of [1, 0]) {
        battle = step(move(move(battle, 0, col), 1, col), []);
        assert.equal(attackSpeed(battle), 125);
        assert.equal(speed(battle, 1), 1.5);
    }
    battle = effects.clear(battle, units.ref(current(battle, 1)));
    assert.equal(speed(battle, 1), 1);
    assert.equal(speed(step(battle, []), 1), 1.5);
});

test("terrain contact is detected from the actual route position", () => {
    const traveller = unit(0, {
        offense: combat.offense,
        route: { alwaysCheckCurrentPoint: true },
        locomotion: { speed: attribute(1, 0), halfBodyWidth: 0,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    });
    traveller.initial = { locomotion: { mode: "WALK" }, route: {
        plan: { startPosition: [0, 0], destination: null,
            checkpoints: [{ type: "MOVE", position: [1, 0], offset: [0, 0], randomizeOffset: false }],
        }, offset: [0, 0],
    } };
    const configured = setup([
        terrain.normal.create({}), terrain.infection.create(infectionParams()),
    ], [traveller], [terrain.infection]);
    const battle = step(configured.battle, []);
    assert.deepEqual(current(battle).position, [1, 0]);
    const scanned = step(battle, []);
    assert.equal(resolveAttack(scanned, current(scanned)), 120);
});
