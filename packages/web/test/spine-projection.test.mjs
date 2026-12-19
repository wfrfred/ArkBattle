import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "arkbattle/core/battle/index.js";
import { BattleProjection, projectSpineUnits } from "arkbattle-web/integration";
import { Hooks } from "arkbattle/core/hook.js";
import { unbalance } from "arkbattle/core/unit/capability/shifting/index.js";
import { modify } from "arkbattle/core/unit/capability/skill/index.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import { battle } from "../../battle/test/helpers/battle.js";
import { spawnEnemy } from "../../battle/test/helpers/enemy.js";
import { deployOperator, placeOperator } from "../../battle/test/helpers/scenario.js";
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
    assert.equal(projectSpineUnits(initial, walking)[0].moving, true);

    const pushed = step(unbalance.applyImpulse(walking, slug.ref, [3, 0]).state, []);
    assert.notDeepEqual(slug.ref.get(pushed).position, slug.ref.get(walking).position);
    assert.equal(projectSpineUnits(walking, pushed)[0].moving, false);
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
