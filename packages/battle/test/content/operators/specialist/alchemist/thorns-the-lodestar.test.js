// Contract: [引星棘刺](../../../../../../../docs/content/operators/specialist/alchemist/thorns-the-lodestar.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import {
    target,
    placeOperator,
    deployOperator,
    advanceTo,
    advanceUntil,
    chargeAndActivate,
    near,
} from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/alchemist/thorns-the-lodestar/parameters.js";
import * as factories from "../../../../../dist/content/operators/specialist/alchemist/thorns-the-lodestar/unit.js";
import { resolve as resolveTinMan } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import { create as tinMan } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import {
    resolveRecoverySpeed,
    resolveDefense,
    resolveResistance,
} from "../../../../../dist/core/unit/capability/vitality/index.js";
import {
    resolveSpeed,
    setRestriction,
} from "../../../../../dist/core/unit/capability/action/index.js";
import { remove, update, setPosition } from "../../../../../dist/core/unit/index.js";
import { heal } from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { updateTile } from "../../../../../dist/core/battle/battlefield.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { replace } from "../../../../../dist/core/battle/deployment/deck/index.js";
import { blocked } from "../../../../../dist/core/battle/blocking/index.js";

const config = { elite: 2, level: 90, trust: 100, potential: 1, skillLevel: 10, module: null };
const y = (level) => ({ id: "uniequip_003_thorn2", level });
const tin = tinMan(
    resolveTinMan(
        { ...config, level: 80, skillIndex: 1, module: { id: "uniequip_002_tinman", level: 1 } },
        tables,
    ),
);
const ally = { side: { value: "ALLY" } };
const token = { ...ally, profession: { base: "TOKEN", sub: null, extra: [] } };
const air = { layer: { type: "AIR" } };
const idle = {
    speed: attribute(100),
    interval: attribute(1),
    engagementAttack: null,
    definitions: [],
};
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const shots = (state, key) =>
    projectiles
        .all(state)
        .filter((p) => p.definition.id === "projectile_chr_thorn2_" + key)
        .toArray();
const fields = (state, key) => shots(state, key).filter((p) => p.state.phase === "FIELD");
const retreat = (state, ref) => remove(state, ref, { reason: "RETREAT" });
const speed = (state, ref) => resolveSpeed(ref.get(state));
const regen = (state, ref) => resolveRecoverySpeed(state, ref.get(state));
function deploy(skillIndex, module = null, position = [1, 1], options = {}) {
    const p = resolve({ ...config, skillIndex, module }, tables);
    return { ...deployOperator(factories, p, position, options), p };
}

test("S1 chooses a full-health summon, stacks ground and air support and only applies Y to cached attack", () => {
    const host = deploy(0, y(1));
    const attack = host.p.attributes.attack * 1.1;
    near(resolveAttack(host.state, host.ref.get(host.state)), attack);
    const summon = target(host.state, [3, 1], token);
    const flyer = target(summon.state, [4, 2], { ...ally, ...air });
    let state = advanceUntil(flyer.state, (s) => fields(s, "s1").length === 2, 250);
    const [first] = fields(state, "s1");
    assert.deepEqual(first.position, [3, 1]);
    for (const ref of [summon.ref, flyer.ref]) {
        near(resolveDefense(state, ref.get(state)), 200);
        near(regen(state, ref), attack * 1.15 * 0.4);
    }
    state = retreat(state, host.ref);
    state = advanceTo(state, first.state.arrivedAt + 241);
    near(resolveDefense(state, flyer.ref.get(state)), 100);
    state = advanceTo(update(state, flyer.ref, setPosition([5, 2])), state.tick + 1);
    near(regen(state, flyer.ref), 0);
});

test("S1 refunds a replacement that loses the chosen ally before release", () => {
    const host = deploy(0);
    const summon = target(host.state, [3, 1], token);
    let state = advanceTo(summon.state, 5);
    state = advanceTo(retreat(state, summon.ref), 21);
    assert.equal(shots(state, "s1").length, 0);
    state = advanceUntil(state, (s) => fields(s, "s1").length === 1, 50);
    assert.deepEqual(fields(state, "s1")[0].position, [1, 1]);
});

test("S2 locks the release tile and each contact restarts both DOT clocks and multiplicative healing suppression", () => {
    const host = deploy(1);
    const enemy = target(host.state, [2.25, 1], {
        vitality: vitality(50000, {
            recoverySpeed: attribute(50),
            recoveryRatio: attribute(0.001),
        }),
    });
    let state = chargeAndActivate(enemy.state, host.ref, 40).state;
    state = advanceUntil(state, (s) => shots(s, "s2").length === 1, 30);
    state = update(state, enemy.ref, setPosition([6, 1]));
    state = advanceUntil(state, (s) => fields(s, "s2").length === 1, 15);
    assert.deepEqual(fields(state, "s2")[0].position, [2, 1]);
    state = update(state, enemy.ref, setPosition([2, 1]));
    state = advanceUntil(state, (s) => host.ref.get(s).skill.activation === null, 50);
    state = skills.activate(state, skills.ref(host.ref.get(state).skill), null).state;
    state = advanceUntil(state, (s) => fields(s, "s2").length === 2, 45);
    const power = resolveAttack(state, host.ref.get(state)) * 1.8;
    state = retreat(state, host.ref);
    near(regen(state, enemy.ref), 25);
    const before = hp(state, enemy.ref);
    state = heal(state, {
        source: null,
        target: enemy.ref,
        parameters: { power: 100, multiplier: 1 },
    }).state;
    near(hp(state, enemy.ref) - before, 25);
    state = advanceTo(update(state, enemy.ref, setPosition([6, 1])), state.tick + 1);
    near(regen(state, enemy.ref), 100);
    state = advanceTo(update(state, enemy.ref, setPosition([2, 1])), state.tick + 1);
    const health = hp(state, enemy.ref);
    state = advanceTo(state, state.tick + 26);
    near(hp(state, enemy.ref), health + (26 * 25) / 30);
    state = advanceTo(state, state.tick + 1);
    near(hp(state, enemy.ref), health + (27 * 25) / 30 - 2 * power);
});

test("T1 samples another alchemist at release, extending only the final S2 footprint after both leave", () => {
    const host = deploy(1, { id: "uniequip_002_thorn2", level: 3 }, [1, 1], { columns: 10 });
    const other = placeOperator(host.state, tin, [2, 1]);
    const close = target(other.state, [7.8, 1], ally);
    const far = target(close.state, [8, 1], ally);
    const flyer = target(far.state, [3, 1], { ...ally, ...air });
    let state = chargeAndActivate(flyer.state, host.ref, 20).state;
    state = advanceUntil(state, (s) => shots(s, "s2").length === 1, 35);
    const attack = host.p.attributes.attack * 1.15;
    near(resolveAttack(state, host.ref.get(state)), attack);
    state = retreat(retreat(state, host.ref), other.ref);
    state = advanceUntil(state, (s) => fields(s, "s2").length === 1, 15);
    const first = fields(state, "s2")[0];
    assert.deepEqual(first.position, [3, 1]);
    near(regen(state, close.ref), 0);
    near(regen(state, flyer.ref), 0);
    state = advanceTo(state, first.state.arrivedAt + 19 * 30);
    near(fields(state, "s2")[0].position[0], 4.5);
    near(regen(state, close.ref), attack * 0.18);
    near(regen(state, far.ref), 0);
    state = advanceTo(state, state.tick + 1);
    near(regen(state, close.ref), 0);
});

test("T2 uses the opening walkable lowland runs, with one shared extra speed from the road or Y anchor", () => {
    const p = resolve({ ...config, skillIndex: 1, module: y(3) }, tables);
    const map = battle([], { columns: 5 }).battlefield.map;
    const base = map.tiles.get(0).state;
    const tiles = map.tiles
        .replace(2, { ...base, placement: "NONE", passability: "WALK_ONLY" })
        .replace(7, { ...base, passability: "FLY_ONLY" })
        .replace(12, { ...base, elevation: "HIGHLAND" });
    let state = battle([], {
        map: { ...map, tiles },
        initialCards: [
            { definition: factories.createCard(p), unitDefinition: factories.create(p) },
        ],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    state = updateTile(updateTile(state, [2, 1], base), [2, 0], { ...base, passability: "NONE" });
    const [card] = cards.all(state, player(state));
    const host = deployUnit(state, {
        card: card.ref,
        tilePosition: [1, 1],
        direction: "RIGHT",
        quote: null,
    });
    const onRoad = target(host.state, [3, 0], { ...air, action: idle });
    const offRoad = target(onRoad.state, [3, 2], { action: idle });
    state = advanceTo(offRoad.state, 3);
    near(speed(state, host.value), 110);
    near(speed(state, onRoad.ref), 80);
    near(speed(state, offRoad.ref), 90);
    state = advanceTo(state, 18);
    near(speed(state, onRoad.ref), 80);
    near(speed(state, offRoad.ref), 80);
    state = retreat(state, host.value);
    near(speed(state, onRoad.ref), 100);
    assert.equal(shots(state, "e003_s2").length, 0);
});

test("S3 uses the fixed diagonal and actual hitbox, with only flying bottles powering a second alchemist's X", () => {
    const host = deploy(2, null, [1, 0]);
    const other = placeOperator(host.state, tin, [3, 2]);
    const inside = target(other.state, [2, 1.7], {
        ...air,
        hitbox: { shape: { type: "BOX", offset: [0, -0.2], halfExtents: [0.15, 0.1] } },
    });
    const outside = target(inside.state, [1, 2]);
    const sp = (state) => skills.resolveRecoverySpeed(state, other.ref.get(state));
    const base = sp(outside.state);
    let state = chargeAndActivate(outside.state, host.ref, 60).state;
    state = advanceUntil(state, (s) => shots(s, "s3").length === 2, 30);
    near(sp(state), base + 0.1);
    state = retreat(state, host.ref);
    state = advanceUntil(state, (s) => shots(s, "s3").length === 0, 16);
    near(sp(state), base);
    near(10000 - hp(state, inside.ref), host.p.attributes.attack * 1.1 * 2.1);
    near(hp(state, outside.ref), 10000);
});

test("S3 point includes actual blocked enemies once and drops the debuff on exit without an extra pulse", () => {
    const host = deploy(2);
    const enemy = target(host.state, [1.5, 1], { blockable: { volume: 1, restrictions: [] } });
    let state = chargeAndActivate(enemy.state, host.ref, 60).state;
    state = advanceUntil(state, (s) => hp(s, enemy.ref) < 10000, 45);
    assert.deepEqual(blocked(state, host.ref), [enemy.ref]);
    state = update(
        state,
        host.ref,
        setRestriction({ id: "test/pause", group: null, value: { allows: () => false } }),
    );
    const power = host.p.attributes.attack * 1.1;
    near(10000 - hp(state, enemy.ref), power * 2.1);
    state = update(state, enemy.ref, setPosition([1, 1]));
    state = advanceTo(state, state.tick + 30);
    near(10000 - hp(state, enemy.ref), power * (2.1 + 2.22));
    state = retreat(state, host.ref);
    state = advanceTo(update(state, enemy.ref, setPosition([2, 1])), state.tick + 1);
    near(resolveAttack(state, enemy.ref.get(state)), 10);
    state = advanceTo(update(state, enemy.ref, setPosition([1, 1])), state.tick + 1);
    near(10000 - hp(state, enemy.ref), power * (2.1 + 2.22));
});

test("S3 linked Y anchor survives retreat, late entry uses capped region age before Arts defense, and a new anchor is independent", () => {
    const host = deploy(2, y(3), [0, 1]);
    let state = chargeAndActivate(host.state, host.ref, 60).state;
    state = advanceUntil(state, (s) => shots(s, "s3_polygon").length === 1, 35);
    const anchor = projectiles.ref(shots(state, "e003_s3")[0]);
    const region = shots(state, "s3_polygon")[0];
    state = retreat(state, host.ref);
    state = advanceTo(state, region.state.groundArea.startsAtTick + 15 * 30);
    const enemy = target(state, [3, 1], {
        vitality: vitality(50000, { defense: attribute(100), resistance: attribute(60) }),
    });
    state = advanceTo(enemy.state, state.tick + 1);
    near(resolveResistance(state, enemy.ref.get(state)), 30);
    near(resolveDefense(state, enemy.ref.get(state)), 50);
    near(resolveAttack(state, enemy.ref.get(state)), 7);
    near(50000 - hp(state, enemy.ref), host.p.attributes.attack * 1.1 * 1.15 * 3.9 * 0.7);
    state = replace(state, cards.supply.setCooldown(host.card.get(state), 0));
    const next = deployUnit(state, {
        card: host.card,
        tilePosition: [1, 2],
        direction: "RIGHT",
        quote: null,
    });
    state = chargeAndActivate(next.state, next.value, 60).state;
    state = advanceUntil(state, (s) => shots(s, "s3_polygon").length === 2, 45);
    assert.equal(shots(state, "e003_s3").length, 2);
    state = retreat(state, next.value);
    state = advanceTo(state, region.state.groundArea.startsAtTick + 23 * 30 + 1);
    assert.equal(anchor.get(state), undefined);
    assert.equal(shots(state, "e003_s3").length, 1);
    near(resolveResistance(state, enemy.ref.get(state)), 60);
});

test("S3 takes lowest capacity then newest operators for a convex footprint, excluding summons", () => {
    const host = deploy(2, null, [0, 2], { rows: 5 });
    const operator = { ...ally, profession: tin.profession, blocker: tin.blocker };
    const heavy = target(host.state, [1, 4], {
        ...operator,
        blocker: { ...tin.blocker, capacity: 2 },
    });
    const low = target(heavy.state, [1, 0], {
        ...operator,
        blocker: { ...tin.blocker, capacity: 0 },
    });
    const upper = target(low.state, [1, 3], operator);
    const far = target(upper.state, [4, 2], operator);
    const lower = target(far.state, [2, 1], operator);
    const summon = target(lower.state, [0, 4], {
        ...token,
        blocker: { ...tin.blocker, capacity: 0 },
    });
    const enemy = target(summon.state, [2, 2]);
    const outside = target(enemy.state, [0, 2]);
    let state = chargeAndActivate(outside.state, host.ref, 60).state;
    state = advanceUntil(state, (s) => shots(s, "s3").length === 4, 30);
    assert.deepEqual(
        shots(state, "s3").map((p) => p.state.destination),
        [
            [1, 0],
            [2, 1],
            [4, 2],
            [1, 3],
        ],
    );
    state = retreat(retreat(state, host.ref), far.ref);
    state = advanceTo(state, state.tick + 15);
    assert.ok(hp(state, enemy.ref) < 10000);
    near(hp(state, outside.ref), 10000);
});

test("S3 overlapping pulses deal independent damage while one stronger debuff wins for all attributes", () => {
    const host = deploy(2);
    let state = chargeAndActivate(host.state, host.ref, 60).state;
    state = advanceUntil(state, (s) => host.ref.get(s).skill.activation === null, 60);
    state = advanceTo(state, 90);
    state = chargeAndActivate(state, host.ref, 60).state;
    state = advanceUntil(state, (s) => shots(s, "s3_polygon").length === 2, 30);
    const [old, fresh] = shots(state, "s3_polygon");
    assert.equal(fresh.state.groundArea.startsAtTick - old.state.groundArea.startsAtTick, 90);
    state = retreat(state, host.ref);
    const enemy = target(state, [1, 1], {
        vitality: vitality(10000, { defense: attribute(100), resistance: attribute(50) }),
    });
    state = advanceTo(enemy.state, fresh.state.groundArea.startsAtTick + 1);
    near(10000 - hp(state, enemy.ref), host.p.attributes.attack * 1.1 * (2.46 + 2.1) * 0.69);
    near(resolveAttack(state, enemy.ref.get(state)), 8.2);
    near(resolveDefense(state, enemy.ref.get(state)), 62);
    near(resolveResistance(state, enemy.ref.get(state)), 31);
    state = projectiles.remove(state, projectiles.ref(old), "EXPLICIT");
    near(resolveAttack(state, enemy.ref.get(state)), 8.5);
    near(resolveDefense(state, enemy.ref.get(state)), 65);
    near(resolveResistance(state, enemy.ref.get(state)), 32.5);
});
