import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "arkbattle/core/hook.js";
import { advance as advanceEffects, install } from "arkbattle/core/effect/index.js";
import { disarm, forceDisarm, sleep } from "arkbattle/core/effects/abnormal/index.js";
import { barrier, damageBlockOnce } from "arkbattle/core/effects/protection/index.js";
import * as projectiles from "arkbattle/core/projectile/index.js";
import * as units from "arkbattle/core/unit/index.js";
import { impact, launch } from "arkbattle/content/common/projectiles/event.js";
import { shieldHooks } from "arkbattle/content/operators/defender/juggernaut/mudrock/talent.js";
import { BoardPresentation } from "arkbattle-web";
import { buildPreviewRanges, BattleProjection, loadPresentation, projectBattleSnapshot, projectRangeTiles } from "arkbattle-web/integration";
import { vitality } from "../../battle/test/helpers/attribute.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { effectInitial } from "../../battle/test/helpers/effect.js";
import { target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { damage, parameters } from "../../battle/test/helpers/vitality.js";

test("projection derives visual roles from independent profession and rank, not side", () => {
    let state = battle();
    const cases = [
        [{ side: { value: "ALLY" }, rank: { value: "BOSS" } }, "ALLY", "ENEMY", null, "BOSS"],
        [{ side: { value: "ENEMY" }, profession: { base: "TOKEN", sub: null, extra: [] } }, "ENEMY", "SUMMON", null, null],
        [{ side: { value: "ENEMY" }, profession: { base: "TRAP", sub: null, extra: [] } }, "ENEMY", "DEVICE", null, null],
        [{ side: { value: "NEUTRAL" }, profession: { base: "GUARD", sub: "LORD", extra: [] } }, "NEUTRAL", "OPERATOR", "GUARD", null],
        [{ side: { value: "ENEMY" } }, "ENEMY", "OTHER", null, null],
    ];
    for (const [definition, side, role, profession, rank] of cases) {
        const initialized = units.initialize(state, {
            definition: { id: `visual/${role}`, hooks: Hooks.empty(), ...definition },
            position: [0, 0], hooks: Hooks.empty(), initial: {},
        });
        state = units.add(initialized.state, initialized.value);
        const projected = projectBattleSnapshot(state, (id) => id).units.find(unit => unit.id === initialized.value.ref.id);
        assert.deepEqual([projected.side, projected.role, projected.profession, projected.rank], [side, role, profession, rank]);
    }
});

test("a cold snapshot uses the loaded unit models and linked projectiles", async () => {
    const missile = target(battle(), [2, 1], { id: "enemy_9016_acstmr" });
    const ray = projectiles.initialize(missile.state, {
        definition: { id: "projectile_enemy_achunt_ray", target: () => missile.ref },
        position: [0, 1], side: "ENEMY", state: {},
    });
    const state = projectiles.add(ray.state, ray.value);
    const content = await loadPresentation(["enemy_9016_acstmr", "enemy_9017_achunt_2"]);
    const { units, projectiles: [line] } = projectBattleSnapshot(state, String, content);
    assert.equal(units[0].visualKind, "PROJECTILE");
    assert.equal(line.linked, true);
    assert.equal(line.targetKey, units[0].key);
});

test("same-tick deaths and projectile termination preserve impact anchors and individual positions", () => {
    const tile = [2, 1];
    const platform = spawn(battle(), {
        id: "platform", hooks: Hooks.empty(), occupancy: { slot: "SUPPORT" },
    }, tile, { occupancy: { tile, direction: null } });
    const operator = spawn(platform.state, {
        id: "operator", hooks: Hooks.empty(), vitality: vitality(1),
        profession: { base: "GUARD", sub: "LORD", extra: [] }, occupancy: { slot: "OCCUPANT" },
    }, tile, { occupancy: { tile, direction: "UP" } });
    const flyer = spawn(operator.state, {
        id: "flyer", hooks: Hooks.empty(), vitality: vitality(1), side: { value: "ENEMY" },
        rank: { value: "NORMAL" }, layer: { type: "AIR" }, facing: { restrictions: [] },
    }, [3, 1], { facing: { direction: "LEFT" } });
    const shot = projectiles.initialize(flyer.state, {
        definition: { id: "shell", target: () => operator.ref }, position: [3, 1], side: "ENEMY", state: {},
    });
    const ref = projectiles.ref(shot.value);
    let state = launch(shot.state, shot.value, flyer.ref);
    state = impact(state, shot.value, operator.ref, [2.1, 1]);
    state = projectiles.update(state, ref, { position: tile });
    state = projectiles.remove(state, ref, "ARRIVED");
    for (const target of [operator.ref, flyer.ref]) {
        state = damage(state, { source: null, target, attackHit: null, parameters: parameters(1, "TRUE") }).state;
        assert.equal(target.get(state), undefined);
    }
    const view = new BoardPresentation();
    const projection = new BattleProjection(flyer.state, view);
    projection.ingest({ ...state, tick: state.tick + 1 });
    const scene = view.frame(1);
    assert.equal(scene.projectiles.length, 0);
    const [start, mark, contact, arrival, hit, airHit] = scene.bursts;
    assert.deepEqual([start.source, start.target.key], ["projectileStarts", airHit.target.key]);
    assert.deepEqual([mark.source, mark.target.key, mark.position], ["projectileTargetStarts", hit.target.key, tile]);
    assert.deepEqual([contact.source, contact.key], ["projectileHits", "shell"]);
    assert.deepEqual(contact.target, { ...hit.target, position: [2.1, 1] });
    assert.deepEqual([arrival.source, arrival.key, arrival.position, arrival.target],
        ["projectileArrivals", "shell", tile, null]);
    assert.equal(hit.target.supported, true);
    assert.deepEqual([hit.target.role, hit.target.tile, hit.target.occupancySlot, hit.target.deployDirection],
        ["OPERATOR", tile, "OCCUPANT", "UP"]);
    assert.deepEqual([airHit.target.role, airHit.target.layer, airHit.target.horizontalFacing],
        ["ENEMY", "AIR", "LEFT"]);
});

test("Mudrock can lose and regain her shield in one tick without losing either burst", async () => {
    const id = "char_311_mudrok";
    const { state, ref } = spawn(battle(), {
        id, vitality: vitality(100),
        hooks: shieldHooks({ interval: 1, capacity: 1, initialLayers: 1, healRatio: 0, extraSp: 0 }),
    }, [1, 1]);
    const board = new BoardPresentation();
    const projection = new BattleProjection(state, board, { content: await loadPresentation([id]) });
    const hit = before => damage({ ...before, events: [] }, {
        target: ref, source: null, attackHit: null, parameters: parameters(1, "TRUE"),
    }).state;
    const restored = advanceEffects(hit(state));
    projection.ingest({ ...restored, tick: 1 });
    const first = board.frame(1);
    assert.deepEqual(first.bursts.map(b => b.key), ["mudrok_buff_01_hit", "mudrok_buff_01_begin"]);
    assert.deepEqual(first.attachments.map(a => a.effect), ["mudrok_buff_01_start"]);

    const broken = hit({ ...restored, tick: 1 });
    projection.ingest({ ...broken, tick: 2 });
    projection.ingest({ ...advanceEffects({ ...broken, tick: 2, events: [] }), tick: 3 });
    board.acknowledge(first);
    const next = board.frame(1);
    assert.notEqual(next.attachments[0].key, first.attachments[0].key);
    assert.deepEqual(next.bursts.map(b => b.key), ["mudrok_buff_01_hit", "mudrok_buff_01_begin"]);
});

test("sleep grants invincibility and suppresses ordinary but not forced disarm", () => {
    const host = spawn(battle(), { id: "sleeper", hooks: Hooks.empty() }, [0, 0]);
    const disarmed = install(host.state, host.ref, disarm, effectInitial).state;
    const sleeping = install(disarmed, host.ref, sleep, effectInitial).state;
    const has = (state, kind) => projectBattleSnapshot(state, id => id).units[0].statuses.some(s => s.kind === kind);
    assert.equal(has(disarmed, "DISARM"), true);
    assert.equal(has(sleeping, "INVINCIBLE"), true);
    assert.equal(has(sleeping, "DISARM"), false);
    const forced = install(sleeping, host.ref, forceDisarm, effectInitial).state;
    assert.equal(has(forced, "DISARM"), true);
});

test("a standard single-use shield and a fractional barrier are visible independently", () => {
    const host = target(battle(), [1, 1]);
    const shielded = install(host.state, host.ref, damageBlockOnce(), effectInitial);
    const { state } = install(shielded.state, host.ref, barrier(0.25), effectInitial);
    const [unit] = projectBattleSnapshot(state, id => id).units;
    assert.ok(unit.statuses.some(status => status.kind === "SHIELD"));
    assert.equal(unit.statuses.find(status => status.kind === "BARRIER")?.amount, 0.25);
});

test("projectRangeTiles rotates RIGHT-facing offsets cleanly and clamps to map bounds", () => {
    const map = battle([], { rows: 4, columns: 8 }).battlefield.map;
    const relative = [
        [0, 0],
        [1, 0],
    ];

    assert.deepEqual(projectRangeTiles(map, [2, 2], relative, "UP"), [
        [2, 2],
        [2, 3],
    ]);
    assert.deepEqual(projectRangeTiles(map, [0, 0], relative, "LEFT"), [[0, 0]]);

    const allDirs = buildPreviewRanges(map, [5, 2], relative);
    assert.deepEqual(allDirs.RIGHT, [
        [5, 2],
        [6, 2],
    ]);
    assert.deepEqual(allDirs.DOWN, [
        [5, 2],
        [5, 1],
    ]);
});
