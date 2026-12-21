import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { step } from "arkbattle/core/battle/index.js";
import { calculateOffset } from "arkbattle/core/battle/blocking/index.js";
import { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import { BattleProjection, loadPresentation, projectSpineUnits } from "arkbattle-web/integration";
import { Hooks } from "arkbattle/core/hook.js";
import { unbalance } from "arkbattle/core/unit/capability/shifting/index.js";
import { modify } from "arkbattle/core/unit/capability/skill/index.js";
import { createOperatorResolver } from "arkbattle/content/operators/catalog.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { spawnEnemy } from "../../battle/test/helpers/enemy.js";
import { deployOperator, placeOperator, target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { attribute, vitality } from "../../battle/test/helpers/attribute.js";
import { tables } from "../../battle/test/helpers/tables.js";
import { createWebServer } from "./web-server.mjs";

const bindings = name => JSON.parse(readFileSync(new URL(`../../../assets/spine-bindings/${name}.json`, import.meta.url)));
const operators = bindings("operators");
const enemies = bindings("enemies");

const ignition = resolveEyjafjalla({
    elite: 1, level: 60, skillIndex: 1, skillLevel: 7, potential: 1, trust: 0, module: null,
}, tables);

test("only the card deployment gets a cue when the same unit definition also spawns directly", () => {
    const { initial, card } = deployOperator(eyjafjalla, ignition, [1, 1]);
    const direct = placeOperator(initial, eyjafjalla.create(ignition), [2, 1]);
    const current = step(direct.state, [{ type: "DEPLOY_UNIT", ref: card, tilePosition: [1, 1], direction: "RIGHT" }]);
    const ref = current.deployment.history[0].unit;
    const projection = new BattleProjection(direct.state);
    projection.ingest(current);
    const { cues } = projection.spineFrame(direct.state, 1);
    assert.deepEqual(cues.filter(cue => cue.type === "DEPLOYED").map(cue => cue.unitKey), [`unit:${ref.id}`]);
});

test("a newly spawned enemy walks without a deployment cue and stops walking while pushed", () => {
    const initial = battle();
    const slug = spawnEnemy(initial, "enemy_1007_slime", "WALK");
    const walking = step(slug.state, []);
    const projection = new BattleProjection(initial);
    projection.ingest(walking);
    assert.equal(projection.spineFrame(initial, 1).cues.some(cue => cue.type === "DEPLOYED"), false);
    assert.equal(projectSpineUnits(walking)[0].moving, true);

    const pushed = step(unbalance.applyImpulse(walking, slug.ref, [3, 0]).state, []);
    assert.notDeepEqual(slug.ref.get(pushed).position, slug.ref.get(walking).position);
    assert.equal(projectSpineUnits(pushed)[0].moving, false);
});

test("enemy playback follows the selected action, opening windup and mode across engagement", async (t) => {
    const server = await createWebServer();
    t.after(() => server.close());
    const { ActorAnimation } = await server.ssrLoadModule("/src/spine/animation.ts");

    const presentation = await loadPresentation(["enemy_1500_skulsr", "enemy_1010_demon", "enemy_1388_wingnt", "enemy_1325_cbgpro", "enemy_10003_trwlpl_2"]);
    function engage(id) {
        const guard = target(battle(), [1.1, 1], {
            side: { value: "ALLY" },
            blocker: { calculateOffset, capacity: 3, rule: blocker.ground, restrictions: [] },
        });
        const enemy = spawnEnemy(guard.state, id, "WALK");
        const key = `unit:${enemy.ref.id}`;
        const projection = new BattleProjection(enemy.state, undefined, presentation);
        const played = [];
        const animation = new ActorAnimation({
            animationDuration: () => 1,
            advance() {},
            play(name, loop, speed) { played.push({ name, loop, speed }); return true; },
        }, {}, enemies[id]);
        const unit = { definitionId: id, deployDirection: null, statuses: [], skill: null };
        const starts = [];
        let state = enemy.state;
        for (let i = 0; i < 70; i++) {
            const previous = state;
            state = step(state, []);
            projection.ingest(state);
            const frame = projection.spineFrame(previous, 0);
            const meta = frame.units.find(u => u.unitKey === key);
            animation.configure(unit, meta);
            animation.advance(1 / 30);
            for (const cue of frame.cues.filter(c => c.unitKey === key)) {
                const index = played.length;
                animation.cue(cue);
                if (cue.type === "ATTACK_STARTED" || cue.type === "ACTION_STARTED") starts.push(played[index]);
            }
            animation.settle(unit, meta);
        }
        if (id === "enemy_10003_trwlpl_2") {
            projection.reset(state);
            const frame = projection.spineFrame(state, 0);
            const unit = frame.units.find((unit) => unit.unitKey === key);
            animation.reset({ active: false, time: frame.timeSeconds, frame: unit });
            assert.equal(played.at(-1).name, "Attack_Idle");
        }
        return starts;
    }

    assert.deepEqual(engage("enemy_1500_skulsr").map(s => s.name), ["Attack", "Combat_NoPre"]);
    assert.deepEqual(engage("enemy_1010_demon").map(s => s.name), ["Attack", "Attack_NoPre"]);
    assert.deepEqual(engage("enemy_1388_wingnt").map(s => s.name), ["A_Attack", "B_Attack"]);
    assert.equal(engage("enemy_1325_cbgpro")[0].speed, 32 / 45);
    assert.deepEqual(engage("enemy_10003_trwlpl_2")[1], { name: "Attack_Idle", loop: true, speed: 1 });
});

test("Ignition selects its skill animation and tracks one projectile from launch through impact", async (t) => {
    const server = await createWebServer();
    t.after(() => server.close());
    const { ActorAnimation } = await server.ssrLoadModule("/src/spine/animation.ts");
    const caster = placeOperator(battle(), eyjafjalla.create(ignition), [1, 1]);
    const target = spawn(caster.state, {
        id: "ignition-target", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
        layer: { type: "GROUND" }, vitality: vitality(10000),
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
    }, [3, 1]);
    const before = modify(target.state, caster.ref, 12, true).state;
    const projection = new BattleProjection(before, () => 1);
    const after = step(before, []);
    projection.ingest(after);
    const frame = projection.spineFrame(before, 1);
    const key = `unit:${caster.ref.id}`;
    const cues = frame.cues.filter(cue => cue.unitKey === key);
    assert.deepEqual(cues.map(cue => cue.type), ["SKILL_ACTIVATED", "ATTACK_STARTED"]);

    const played = [];
    const animation = new ActorAnimation({
        animationDuration: () => 1,
        play: clip => { played.push(clip); return true; },
    }, { idle: "Idle", attack: "Attack", skills: { "1": { loop: "Ignition", via: "attack" } } });
    animation.configure({ deployDirection: "RIGHT" }, frame.units.find(unit => unit.unitKey === key));
    animation.reset({ active: false });
    for (const cue of cues) animation.cue(cue);
    assert.equal(played.at(-1), "Ignition");

    const flight = [];
    let state = after;
    for (let i = 0; i < 60; i++) {
        state = step(state, []);
        flight.push(...projection.ingest(state).filter(event => event.type.startsWith("PROJECTILE_")));
        if (flight.at(-1)?.type === "PROJECTILE_ENDED") break;
    }
    assert.deepEqual(flight.map(event => event.type), ["PROJECTILE_LAUNCHED", "PROJECTILE_IMPACT", "PROJECTILE_ENDED"]);
    assert.equal(flight[0].sourceKey, key);
    assert.equal(new Set(flight.map(event => event.projectileKey)).size, 1);
});

async function nativeActor(t) {
    const server = await createWebServer();
    t.after(() => server.close());
    const { ActorAnimation } = await server.ssrLoadModule("/src/spine/animation.ts");

    return function actor(definitionId, skillId, mode, deployDirection = "RIGHT") {
        const played = [];
        const animation = new ActorAnimation({
            animationDuration: () => 1,
            advance() {},
            play(name, loop, speed, offset) {
                played.push(offset ? [name, loop, speed, offset] : [name, loop, speed]);
                return true;
            },
        }, { idle: "Idle", attack: "Attack" }, operators[definitionId]);
        animation.configure({ definitionId, deployDirection }, { skillId, mode });
        animation.reset({ active: false });
        return { animation, played, cue: (type, data) => animation.cue({ type, ...data }) };
    };
}

test("native branches follow the actual action, aim release and interrupted reload", async (t) => {
    const actor = await nativeActor(t);
    const shield = actor("char_1034_jesca2", "skchr_jesca2_3", null, "DOWN");
    shield.cue("SKILL_ACTIVATED");
    shield.cue("ACTION_STARTED", { actionId: "jessica-the-liberated/extra-bomb" });
    shield.cue("ATTACK_STARTED", { actionId: "jessica-the-liberated/s3-attack" });
    assert.deepEqual(shield.played.slice(-2).map(([name]) => name), ["Skill_Down_3_Skill", "Skill_Down_3_Loop"]);

    const aim = actor("char_4193_lemuen", "skchr_lemuen_2");
    aim.cue("SKILL_ACTIVATED");
    aim.cue("ATTACK_STARTED", { variant: "AIM", endOnRelease: true });
    aim.animation.advance(1);
    assert.deepEqual(aim.played.at(-1), ["Skill_2_Idle", true, 1]);
    aim.animation.reset({ active: true, frame: { pendingAction: { actionId: "lemuen/s2-attack", variant: "AIM", endOnRelease: true } } });
    aim.cue("ACTION_RELEASED");
    assert.equal(aim.played.at(-1)[0], "Skill_2_End");
    aim.cue("ACTION_FINISHED");
    aim.cue("ATTACK_STARTED", { variant: "NORMAL", hasBegin: true });
    assert.equal(aim.played.at(-1)[0], "Attack_Begin");

    aim.cue("ATTACK_STARTED", { owner: 8, actionId: "lemuen/s2-attack", variant: "AIM", endOnRelease: true });
    aim.cue("ATTACK_SESSION_ENDED", { actionId: "lemuen/s2-attack" });
    aim.cue("ACTION_CANCELLED", { owner: 7 });
    aim.animation.advance(1);
    assert.equal(aim.played.at(-1)[0], "Skill_2_Idle");
    aim.cue("ACTION_CANCELLED", { owner: 8 });
    assert.equal(aim.played.at(-1)[0], "Idle");

    const hunter = actor("char_4211_snhunt", "skchr_snhunt_2");
    hunter.cue("ACTION_STARTED", { variant: "RELOAD" });
    hunter.cue("ACTION_CANCELLED");
    hunter.cue("SKILL_ACTIVATED");
    hunter.cue("ATTACK_STARTED", { hasBegin: true });
    assert.equal(hunter.played.at(-1)[0], "Skill_2_Begin");
});

test("Vigil selects one ability per volley even across a projection reset", async (t) => {
    const actor = await nativeActor(t);
    const id = "char_427_vigil";
    const { card } = createOperatorResolver(tables)(id, {
        elite: 2, level: 90, skillIndex: 2, skillLevel: 10, potential: 1, trust: 100, module: null,
    });
    const owner = placeOperator(battle(), card.unitDefinition, [1, 1]);
    const enemy = target(owner.state, [2, 1], { vitality: vitality(50000) });
    let state = modify(enemy.state, owner.ref, 100, true).state;
    const projection = new BattleProjection(state);
    const { animation, played } = actor(id, "skchr_vigil_3");
    for (let tick = 0; tick < 100; tick++) {
        const previous = state;
        if (tick === 15) {
            projection.reset(state);
            animation.reset({ active: true });
        }
        state = step(state, tick === 0 ? [{ type: "SKILL", ref: owner.ref, operation: "ACTIVATE" }] : []);
        projection.ingest(state);
        for (const cue of projection.spineFrame(previous, 0).cues) {
            if (cue.unitKey === `unit:${owner.ref.id}`) animation.cue(cue);
        }
    }
    assert.deepEqual(played.map(([name]) => name).filter(name => name.startsWith("Skill3_Attack")).slice(0, 3),
        ["Skill3_Attack_A", "Skill3_Attack_B", "Skill3_Attack_C"]);
});

test("rest follows current form while a queued action retains its starting mode", async (t) => {
    const actor = await nativeActor(t);
    const doll = actor("char_4016_kazema", "skchr_kazema_2", "Stand");
    doll.cue("ATTACK_STARTED", { mode: null });
    doll.cue("ACTION_FINISHED");
    doll.cue("ATTACK_STARTED", { mode: "Stand" });
    assert.deepEqual(doll.played.map(([name]) => name), ["Idle_B", "Attack", "Idle_B", "Attack_B"]);

    const yu = actor("char_2026_yu", "skchr_yu_3");
    yu.cue("SKILL_ACTIVATED");
    yu.animation.advance(1);
    yu.cue("ATTACK_STARTED", { normalAttack: true });
    assert.deepEqual(yu.played.slice(-3).map(([name]) => name), ["Skill_3_Begin", "Skill_3_Idle", "Skill_3_Loop"]);
});

test("native bindings keep the same Loop key on its owning mode, attack or skill stage", async (t) => {
    const actor = await nativeActor(t);

    const theatre = actor("char_1042_phatm2", "skchr_phatm2_3");
    theatre.cue("SKILL_ACTIVATED");
    theatre.animation.advance(1);
    theatre.cue("ATTACK_STARTED", { timeFactor: 0.5 });
    theatre.cue("ACTION_FINISHED");
    theatre.cue("ATTACK_STARTED", { timeFactor: 0.5 });
    assert.deepEqual(theatre.played, [["Idle", true, 1], ["Skill_3_Begin", false, 1], ["Skill_3_Loop", true, 1]]);

    const slash = actor("char_188_helage", "skchr_helage_3");
    slash.cue("SKILL_ACTIVATED");
    assert.deepEqual(slash.played, [["Idle", true, 1]]);
    const session = { actionId: "hellagur/s3-attack", session: true };
    slash.cue("ATTACK_STARTED", { ...session, hasBegin: true, timeFactor: 0.5 });
    slash.cue("ATTACK_BODY_STARTED", { timeFactor: 2 });
    slash.cue("ACTION_FINISHED");
    slash.cue("ATTACK_STARTED", { ...session, hasBegin: false, timeFactor: 1 });
    slash.cue("ACTION_FINISHED");
    slash.cue("ATTACK_SESSION_ENDED", session);
    assert.deepEqual(slash.played.slice(1), [
        ["Skill_3_Begin", false, 2], ["Skill_3_Loop", true, 0.5],
        ["Skill_3_Loop", true, 1], ["Skill_3_End", false, 1],
    ]);

    const cast = actor("char_4116_blkkgt", "skchr_blkkgt_3");
    cast.cue("SKILL_STARTUP_STARTED");
    cast.cue("SKILL_ACTIVATED");
    cast.cue("SKILL_STARTUP_ENDED");
    cast.cue("SKILL_STAGE_STARTED", { index: 1 });
    cast.cue("SKILL_ENDED", { end: "FINISHED" });
    assert.deepEqual(cast.played.map(([name]) => name), [
        "Idle", "Skill_3_Begin", "Skill_3_Loop", "Skill_3_End",
    ]);

    const spin = actor("char_311_mudrok", "skchr_mudrok_2");
    spin.cue("SKILL_ACTIVATED");
    assert.deepEqual(spin.played.at(-1), ["Skill_1", false, 1]);
});

test("Mudrock wakes before the shelter deadline, including on seek, and attacks immediately", async (t) => {
    const actor = await nativeActor(t);
    const id = "char_311_mudrok";
    const { card } = createOperatorResolver(tables)(id, {
        elite: 2, level: 90, skillIndex: 2, skillLevel: 10, potential: 1, trust: 100, module: null,
    });
    const owner = placeOperator(battle(), card.unitDefinition, [1, 1]);
    const enemy = target(owner.state, [2, 1], { vitality: vitality(50000) });
    const before = modify(enemy.state, owner.ref, 100, true).state;
    const projection = new BattleProjection(before, undefined, await loadPresentation([id]));
    const key = `unit:${owner.ref.id}`;
    const { animation, played } = actor(id, "skchr_mudrok_3");
    let state = before;
    let time = 0;
    for (let tick = 0; tick <= 300; tick++) {
        const previous = state;
        state = step(state, tick === 0 ? [{ type: "SKILL", ref: owner.ref, operation: "ACTIVATE" }] : []);
        projection.ingest(state);
        const frame = projection.spineFrame(previous, 0);
        animation.advance(frame.timeSeconds - time);
        time = frame.timeSeconds;
        for (const cue of frame.cues) {
            if (cue.unitKey === key) animation.cue(cue);
        }
        if (time === 9) assert.equal(played.at(-1)[0], "Skill_2_Awake");
        if (time === 9.5) {
            projection.reset(state);
            const unit = projection.spineFrame(state, 0).units.find((unit) => unit.unitKey === key);
            animation.reset({ active: true, frame: unit, time });
            assert.deepEqual(played.at(-1), ["Skill_2_Awake", false, 1, 0.5]);
        }
    }
    assert.equal(played.at(-1)[0], "Skill_2_Attack");
    assert.equal(played.at(-1)[3] ?? 0, 0);
});

test("playback keys sharing a Spine clip keep distinct loop and switch policies", async (t) => {
    const server = await createWebServer();
    t.after(() => server.close());
    const { Track } = await server.ssrLoadModule("/src/spine/track.ts");
    const played = [];
    const track = new Track({
        animationDuration: () => 1,
        advance() {},
        play(name, loop) { played.push([name, loop]); return true; },
    }, operators.char_4204_mantra);
    const owner = {};
    track.play({ key: "Skill_2_Loop", owner });
    track.play({ key: "Idle", owner }, { Skill_2_Loop: { Idle: null } });
    track.play({ key: "Skill_2_Attack", owner });
    track.play({ key: "Idle", owner });
    track.advance(1, false);
    assert.deepEqual(played, [
        ["Skill_2_Loop", true], ["Skill_2_Loop", false], ["Skill_2_End", false], ["Idle", true],
    ]);
});

test("short and extended channels respect the current deadline and restore the latest pose", async (t) => {
    const actor = await nativeActor(t);
    const short = actor("char_311_mudrok", "skchr_mudrok_3");
    short.cue("SKILL_ACTIVATED", { channelTime: { startedAtSeconds: 0, endsAtSeconds: 1 } });
    short.animation.advance(0.5);
    assert.deepEqual(short.played.slice(-2), [["Skill_2_Begin", false, 2], ["Skill_2_Awake", false, 2]]);

    const extended = actor("char_4139_papyrs", "skchr_papyrs_2");
    extended.cue("SKILL_ACTIVATED", { owner: 8, channelTime: { startedAtSeconds: 0, endsAtSeconds: 2 } });
    extended.animation.advance(1);
    extended.animation.configure({ deployDirection: "RIGHT" }, {
        skillId: "skchr_papyrs_2", activation: { owner: 8, startedAtSeconds: 0, endsAtSeconds: 3 },
    });
    extended.animation.advance(2);
    extended.cue("SKILL_ENDED", { owner: 8, end: "FINISHED" });
    extended.animation.advance(1);
    assert.deepEqual(extended.played.slice(-2).map(([name]) => name), ["Skill_2_End", "Idle"]);
});
