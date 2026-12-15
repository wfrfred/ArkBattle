// Contract: [Ebenholz](../../../../../../../docs/content/operators/caster/mystic-caster/ebenholz.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { battle } from "../../../../helpers/battle.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    placeOperator,
    target,
} from "../../../../helpers/scenario.js";
import { attribute, vitality, elemental } from "../../../../helpers/attribute.js";
import { blockOnce, effectInitial } from "../../../../helpers/effect.js";
import { resolve } from "../../../../../dist/content/operators/caster/mystic-caster/ebenholz/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mystic-caster/ebenholz/unit.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import { get as getTile } from "../../../../../dist/core/battlefield/map/map.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as ep from "../../../../../dist/core/battle/resource/ep/damage/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { enemyBursts } from "../../../../../dist/core/effects/elemental/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { all } from "../../../../../dist/core/unit/index.js";

function setup(skillIndex, equip = null, options = {}) {
    const module = equip === null ? null : { id: "uniequip_00" + equip + "_ebnhlz", level: 3 };
    const p = resolve(
        { elite: 2, level: 90, skillIndex, skillLevel: 10, potential: 1, trust: 100, module },
        tables,
    );
    const { state, ref } = placeOperator(battle([], options), create(p), [1, 1]);
    const inventory = (s) => ref.get(s).action.actions.get("ebenholz/charge").state;
    return {
        state,
        ref,
        p,
        inventory,
        store: (s, n) => advanceUntil(s, (b) => inventory(b).energy === n, 500),
    };
}
const enemy = (s, pos = [3, 1], overrides = {}) =>
    target(s, pos, { vitality: vitality(100000), ...overrides });
const damage = (s) => s.events.filter((e) => e.type === "DAMAGE");
const impact = (s) => advanceUntil(s, (b) => damage(b).length > 0, 120);
const remnants = (s) =>
    all(s)
        .filter((u) => u.definition.id === "token_10024_ebnhlz_rcube")
        .toArray();

test("X keeps its fifth charge for elites and S1 scales every stored shot on release", () => {
    const { state, ref, p, store, inventory } = setup(0, 2);
    const full = store(state, 5);
    const ordinary = enemy(full);
    const first = impact(chargeAndRequest(ordinary.state, ref, 100));
    assert.deepEqual(inventory(first), { energy: 1, special: 1 });
    const power = p.attributes.attack;
    const amounts = damage(first).map((e) => e.amount);
    assert.equal(amounts.length, 10);
    near(amounts[0], power * 0.15);
    near(amounts[1], power * 0.5);
    near(amounts[3], power * 0.5 * 1.43);
    const second = impact(first);
    assert.equal(damage(second).length, 2);
    const boss = enemy(second, [2, 1], {
        rank: { value: "BOSS" },
        targetable: {
            category: "DEFAULT",
            hatred: "ROUTE_DISTANCE",
            taunt: attribute(2, -2, 2),
            restrictions: [],
        },
    });
    const third = impact(boss.state);
    assert.equal(inventory(third).energy, 0);
    assert.deepEqual(
        damage(third).map((e) => e.targetUnitId),
        [boss.ref.id, boss.ref.id],
    );
});

test("Y checks stock every nine ticks, including the elite reserve, and splashes only neighbors", () => {
    const { state, ref, p, store, inventory } = setup(0, 3);
    const one = store(state, 1);
    const base = p.attributes.attackSpeed;
    assert.equal(resolveSpeed(ref.get(one)), base);
    const checked = advanceTo(one, one.tick + 9);
    assert.equal(resolveSpeed(ref.get(checked)), base + 30);
    const main = enemy(store(checked, 4));
    const neighbor = enemy(main.state, [3, 1.5]);
    const result = impact(neighbor.state);
    const hits = damage(result);
    assert.equal(hits.filter((e) => e.targetUnitId === main.ref.id).length, 4);
    const splash = hits.filter((e) => e.targetUnitId === neighbor.ref.id);
    assert.equal(splash.length, 4);
    splash.forEach((e) => near(e.amount, p.attributes.attack * 0.36));
    assert.deepEqual(inventory(result), { energy: 1, special: 1 });
    assert.equal(resolveSpeed(ref.get(advanceTo(result, result.tick + 10))), base + 30);
});

test("S3 converts both slots, skips ordinary enemies and restores one reserve on STOP", () => {
    const { state, ref, p, store, inventory } = setup(2);
    const normal = enemy(store(state, 2));
    const active = chargeAndRequest(normal.state, ref, 100);
    assert.deepEqual(inventory(active), { energy: 2, special: 2 });
    const next = store(active, 3);
    assert.equal(inventory(next).special, 3);
    const stopped = skills.operate(next, ref.get(next).skill.activation.ref, "STOP").state;
    assert.deepEqual(inventory(stopped), { energy: 3, special: 1 });
    const elite = enemy(next, [3, 2], { rank: { value: "ELITE" } });
    const hit = impact(elite.state);
    assert.equal(damage(hit).length, 4);
    assert.ok(damage(hit).every((e) => e.targetUnitId === elite.ref.id));
    near(damage(hit)[1].amount, p.attributes.attack * 1.65 * 1.35 * 1.4);
    assert.equal(inventory(hit).energy, 0);
});

test("Delta uses arts output before blocking and adds elemental HP even with a neighbor", () => {
    const { state, p } = setup(0, 4);
    const first = enemy(state, [3, 1], { elemental: elemental(enemyBursts) });
    const blocked = install(first.state, first.ref, blockOnce(), effectInitial).state;
    const result = impact(blocked);
    const injury = result.events.filter((e) => e.type === "ELEMENTAL_INJURY");
    assert.equal(injury.length, 2);
    near(injury[0].amount, p.attributes.attack * 0.3 * 0.08);
    near(injury[1].amount, p.attributes.attack * 0.08);
    assert.deepEqual(
        damage(result).map((e) => e.amount),
        [0, p.attributes.attack],
    );
    const burst = ep.deal(first.state, {
        source: null,
        target: first.ref,
        attackType: "NONE",
        applyWay: "NONE",
        nature: "DAMAGE",
        parameters: { type: "NECROSIS", power: 1000 },
    }).state;
    const group = enemy(burst, [3, 1.5]);
    const contact = advanceUntil(
        group.state,
        (s) => damage(s).some((e) => e.damageType === "ARTS"),
        50,
    );
    near(
        damage(contact).find((e) => e.damageType === "ELEMENTAL").amount,
        p.attributes.attack * 0.3,
    );
});

function high(state, x, placement) {
    const tile = [x, 1];
    return updateTile(state, tile, {
        ...getTile(state.battlefield.map, tile).state,
        placement,
        elevation: "HIGHLAND",
        passability: "FLY_ONLY",
    });
}
test("S2 keeps SP without a site, places one free remnant and spends the elite reserve first", () => {
    const { state, ref, inventory, store } = setup(1, null, { columns: 4, rows: 2 });
    let field = state;
    for (let x = 0; x < 4; x++)
        for (let y = 0; y < 2; y++)
            field = updateTile(field, [x, y], {
                ...getTile(field.battlefield.map, [x, y]).state,
                placement: "NONE",
            });
    const full = store(skills.modify(field, ref, 100, false).state, 4);
    assert.equal(ref.get(full).skill.activation, null);
    const single = advanceUntil(high(full, 2, "RANGED"), (s) => remnants(s).length === 1, 120);
    assert.deepEqual(inventory(single), { energy: 4, special: 1 });
    assert.equal(remnants(retreat(single, ref)).length, 0);
    const pair = advanceUntil(
        high(high(full, 2, "RANGED"), 3, "RANGED"),
        (s) => remnants(s).length === 2,
        120,
    );
    assert.deepEqual(inventory(pair), { energy: 3, special: 0 });
    const remnant = remnants(single)[0].ref;
    assert.ok(remnant.get(advanceTo(single, single.tick + 899)));
    assert.equal(remnant.get(advanceTo(single, single.tick + 900)), undefined);
});

test("S2 wins the next attack turn and its highland remnant reselects ground victims, pushes and applies Delta", () => {
    const { state, ref, p, store } = setup(1, 4, { columns: 3, rows: 2 });
    let field = high(state, 2, "RANGED");
    for (let x = 0; x < 3; x++)
        field = updateTile(field, [x, 0], {
            ...getTile(field.battlefield.map, [x, 0]).state,
            placement: "NONE",
        });
    const first = enemy(store(field, 1), [2, 1]);
    const cast = advanceUntil(
        skills.modify(first.state, ref, 100, false).state,
        (s) => remnants(s)[0]?.skill.activation != null,
        120,
    );
    const token = remnants(cast)[0];
    assert.deepEqual(token.position, [2, 1]);
    const air = enemy(cast, [2, 1], { layer: { type: "AIR" } });
    const arrival = target(
        air.state,
        [2.4, 1],
        {
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            elemental: elemental(enemyBursts),
            shiftable: {
                massLevel: attribute(1),
                restrictions: [],
                body: {
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                    mass: 1,
                    frictionFactor: 0,
                },
            },
        },
        { locomotion: { mode: "WALK" } },
    );
    const hit = impact(arrival.state);
    assert.equal(damage(hit)[0].tick - token.skill.activation.startedAtTick, 28);
    assert.deepEqual(
        damage(hit).map((e) => e.targetUnitId),
        [first.ref.id, arrival.ref.id],
    );
    near(damage(hit)[1].amount, p.attributes.attack * 2.45);
    near(
        hit.events.find((e) => e.type === "ELEMENTAL_INJURY").amount,
        p.attributes.attack * 2.45 * 0.08,
    );
    assert.ok(arrival.ref.get(hit).shiftable.unbalance.velocity[0] < 0);
    assert.equal(token.ref.get(hit), undefined);
});
