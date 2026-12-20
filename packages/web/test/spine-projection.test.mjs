import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "arkbattle/core/battle/index.js";
import { calculateOffset } from "arkbattle/core/battle/blocking/index.js";
import { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import { BattleProjection, projectSpineUnits } from "arkbattle-web/integration";
import { Hooks } from "arkbattle/core/hook.js";
import { unbalance } from "arkbattle/core/unit/capability/shifting/index.js";
import { modify } from "arkbattle/core/unit/capability/skill/index.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { spawnEnemy } from "../../battle/test/helpers/enemy.js";
import { deployOperator, placeOperator, target } from "../../battle/test/helpers/scenario.js";
import { spawn } from "../../battle/test/helpers/unit.js";
import { attribute, vitality } from "../../battle/test/helpers/attribute.js";
import { tables } from "../../battle/test/helpers/tables.js";
import { createWebServer } from "./web-server.mjs";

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

    function engage(id) {
        const guard = target(battle(), [1.1, 1], {
            side: { value: "ALLY" },
            blocker: { calculateOffset, capacity: 3, rule: blocker.ground, restrictions: [] },
        });
        const enemy = spawnEnemy(guard.state, id, "WALK");
        const key = `unit:${enemy.ref.id}`;
        const projection = new BattleProjection(enemy.state);
        const played = [];
        const animation = new ActorAnimation({
            animationDuration: () => 1,
            advance() {},
            play(name, loop, speed) { played.push({ name, loop, speed }); return true; },
        }, {});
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
    animation.reset(false);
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

test("native bindings keep the same Loop key on its owning mode, attack or skill stage", async (t) => {
    const server = await createWebServer();
    t.after(() => server.close());
    const { ActorAnimation } = await server.ssrLoadModule("/src/spine/animation.ts");

    function actor(definitionId, skillId) {
        const played = [];
        const animation = new ActorAnimation({
            animationDuration: () => 1,
            advance() {},
            play(name, loop, speed, offset) {
                played.push(offset ? [name, loop, speed, offset] : [name, loop, speed]);
                return true;
            },
        }, { idle: "Idle", attack: "Attack" });
        animation.configure({ definitionId, deployDirection: "RIGHT" }, { skillId });
        animation.reset(false);
        return { animation, played, cue: (type, data) => animation.cue({ type, ...data }) };
    }

    const theatre = actor("char_1042_phatm2", "skchr_phatm2_3");
    theatre.cue("SKILL_ACTIVATED");
    theatre.cue("ATTACK_STARTED", { timeFactor: 0.5 });
    theatre.cue("ACTION_FINISHED");
    theatre.cue("ATTACK_STARTED", { timeFactor: 0.5 });
    assert.deepEqual(theatre.played, [["Idle", true, 1], ["Skill_3_Loop", true, 1]]);

    const slash = actor("char_188_helage", "skchr_helage_3");
    slash.cue("SKILL_ACTIVATED");
    assert.deepEqual(slash.played, [["Idle", true, 1]]);
    slash.cue("ATTACK_STARTED", { hasBegin: true, timeFactor: 0.5 });
    slash.cue("ATTACK_BODY_STARTED", { timeFactor: 2 });
    slash.cue("ACTION_FINISHED");
    slash.cue("ATTACK_STARTED", { hasBegin: false, timeFactor: 1 });
    assert.deepEqual(slash.played.slice(1), [
        ["Skill_3_Begin", false, 2], ["Skill_3_Loop", false, 0.5],
        ["Skill_3_End", false, 1], ["Skill_3_Loop", false, 1],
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

    const shelter = actor("char_311_mudrok", "skchr_mudrok_3");
    shelter.animation.reset(true);
    shelter.cue("SKILL_STAGE_STARTED", { index: 1 });
    shelter.cue("ATTACK_STARTED", { normalAttack: true, timeFactor: 2 });
    shelter.animation.advance(1);
    assert.deepEqual(shelter.played.slice(-3), [
        ["Skill_2_Sleep", true, 1], ["Skill_2_Awake", false, 1], ["Skill_2_Attack", false, 0.5, 0.5],
    ]);
    shelter.animation.reset(true, false, 1);
    assert.equal(shelter.played.at(-1)[0], "Skill_2_Idle");
});
