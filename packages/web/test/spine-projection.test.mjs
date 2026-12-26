import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isContentEvent, step } from "arkbattle/core/battle/index.js";
import { calculateOffset } from "arkbattle/core/battle/blocking/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import { remove } from "arkbattle/core/unit/index.js";
import { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import { unbalance } from "arkbattle/core/unit/capability/shifting/index.js";
import { modify } from "arkbattle/core/unit/capability/skill/index.js";
import {
    actionStarted,
    attackSessionEnded,
    attackStarted,
    skillStageStarted,
    skillStartupEnded,
    skillStartupStarted,
} from "arkbattle/content/common/actions/event.js";
import { createOperatorResolver } from "arkbattle/content/operators/catalog.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import * as jessica from "arkbattle/content/operators/defender/sentry-protector/jessica-the-liberated/unit.js";
import { resolve as resolveJessica, tokenId } from "arkbattle/content/operators/defender/sentry-protector/jessica-the-liberated/parameters.js";
import { BoardPresentation } from "arkbattle-web";
import { BattleProjection, loadPresentation } from "arkbattle-web/integration";
import { battle } from "../../battle/test/helpers/battle.js";
import { spawnEnemy } from "../../battle/test/helpers/enemy.js";
import { deployOperator, near, placeOperator, target } from "../../battle/test/helpers/scenario.js";
import { vitality } from "../../battle/test/helpers/attribute.js";
import { tables } from "../../battle/test/helpers/tables.js";
import { damage, parameters } from "../../battle/test/helpers/vitality.js";

const bindings = name => JSON.parse(readFileSync(new URL(`../../../assets/spine-bindings/${name}.json`, import.meta.url)));
const operators = bindings("operators");
const enemies = bindings("enemies");
const resolveOperator = createOperatorResolver(tables);
const profile = { elite: 2, level: 90, skillLevel: 10, potential: 1, trust: 100, module: null };

function operator(id, skill, position = [2, 1], hp = 50000) {
    const { card } = resolveOperator(id, {
        ...profile, level: tables.characters[id].phases[2].maxLevel, skillIndex: skill - 1,
    });
    const owner = placeOperator(battle(), card.unitDefinition, [1, 1]);
    if (position) owner.state = target(owner.state, position, { vitality: vitality(hp) }).state;
    return owner;
}

function clipOf(scene, ref) {
    const unit = scene.units.find(unit => unit.key === `unit:${ref.id}`);
    assert.ok(unit?.clip, `expected a clip for unit ${ref.id} at tick ${scene.tick}`);
    return unit.clip;
}

function check(clip, name, loop, localSeconds) {
    assert.equal(clip.name, name);
    assert.equal(clip.loop, loop);
    if (localSeconds !== undefined) near(clip.localSeconds, localSeconds);
}

async function watch({ state, ref }, model) {
    const id = ref.get(state).definition.id;
    model ??= { binding: operators[id] ?? enemies[id], duration: () => 1 };
    const board = new BoardPresentation();
    const projection = new BattleProjection(state, board, {
        content: await loadPresentation([id]),
        resolveAnimation: key => key === id ? model : undefined,
    });
    return {
        state, ref,
        frame: (alpha = 1) => board.frame(alpha),
        clip(alpha) { return clipOf(this.frame(alpha), ref); },
        reset() { projection.reset(this.state); },
        tick(commands = []) {
            this.state = step(this.state, commands);
            projection.ingest(this.state);
            return this.state.events;
        },
        activate() {
            this.state = modify(this.state, ref, 100, true).state;
            return this.tick([{ type: "SKILL", ref, operation: "ACTIVATE" }]);
        },
        to(tick) {
            assert.ok(this.state.tick <= tick);
            while (this.state.tick < tick) this.tick();
        },
        until(key, limit = 90) {
            for (let i = 0; i < limit; i++) {
                const event = this.tick().find(event =>
                    typeof key === "string" ? event.type === key : isContentEvent(event, key));
                if (event) return event;
            }
            assert.fail(`${id} did not emit ${key.id ?? key} within ${limit} ticks`);
        },
    };
}

test("only the card deployment plays Start, sampled within the completed step", async () => {
    const ignition = resolveEyjafjalla({ ...profile, skillIndex: 1 }, tables);
    const { initial, card } = deployOperator(eyjafjalla, ignition, [1, 1]);
    const run = await watch(placeOperator(initial, eyjafjalla.create(ignition), [2, 1]));
    run.tick([{ type: "DEPLOY_UNIT", ref: card, tilePosition: [1, 1], direction: "RIGHT" }]);
    const ref = card.get(run.state).deployment.get(run.state).history.find(entry => entry.card === card).unit;
    check(run.clip(), "Idle", true);
    check(clipOf(run.frame(0.5), ref), "Start", false, 0.5 / 30);
    check(clipOf(run.frame(), ref), "Start", false, 1 / 30);
    run.reset();
    check(clipOf(run.frame(), ref), "Idle", true);
});

test("opening deployments play once per entry at tick zero while seeking restores the pose", () => {
    const ignition = resolveEyjafjalla({ ...profile, skillIndex: 1 }, tables);
    const { initial, state, ref } = deployOperator(eyjafjalla, ignition, [1, 1]);
    const board = new BoardPresentation();
    const projection = new BattleProjection(initial, board, {
        resolveAnimation: id => ({ binding: operators[id], duration: () => 1 }),
        resolveEffects: () => ({ start: { prefab: "landing" } }),
    });
    projection.ingest(state);
    check(clipOf(board.frame(1), ref), "Start", false, 0);
    const next = placeOperator(state, eyjafjalla.create(ignition), [2, 1]).state;
    projection.ingest(next);
    assert.deepEqual(board.frame(1).bursts.map(b => b.position), [[1, 1], [2, 1]]);
    projection.ingest(step(next, []));
    check(clipOf(board.frame(1), ref), "Start", false, 1 / 30);
    projection.reset(state);
    projection.ingest(state);
    check(clipOf(board.frame(1), ref), "Idle", true);
});

test("a newly spawned enemy walks but does not walk while being pushed", async () => {
    const run = await watch(spawnEnemy(battle(), "enemy_1007_slime", "WALK"));
    run.tick();
    check(run.clip(), "Move_Loop", true);
    const before = run.ref.get(run.state).position;
    run.state = unbalance.applyImpulse(run.state, run.ref, [3, 0]).state;
    run.tick();
    assert.notDeepEqual(run.ref.get(run.state).position, before);
    check(run.clip(), "Idle", true);
});

async function engage(id) {
    const guard = target(battle(), [1.1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 3, rule: blocker.ground, restrictions: [] },
    });
    return watch(spawnEnemy(guard.state, id, "WALK"));
}

for (const [id, opening, followUp] of [
    ["enemy_1500_skulsr", "Attack", "Combat_NoPre"],
    ["enemy_1010_demon", "Attack", "Attack_NoPre"],
    ["enemy_1388_wingnt", "A_Attack", "B_Attack"],
]) {
    test(`${id} selects its opening and follow-up from the actual engagement`, async () => {
        const run = await engage(id);
        run.until(attackStarted);
        check(run.clip(), opening, false);
        run.until(attackStarted);
        check(run.clip(), followUp, false);
    });
}

test("the enemy's attack factor scales the sampled clip", async () => {
    const run = await engage("enemy_1325_cbgpro");
    run.until(attackStarted);
    check(run.clip(), "Attack", false, (32 / 45) / 30);
});

test("the maneater's ongoing meal survives a seek", async () => {
    const run = await engage("enemy_10003_trwlpl_2");
    run.until(attackStarted);
    check(run.clip(), "Attack_Begin", false);
    run.until(actionStarted);
    check(run.clip(), "Attack_Idle", true);
    run.to(70);
    run.reset();
    check(run.clip(), "Attack_Idle", true);
});

test("Ignition selects the skill strike and tracks its projectile through contact", async () => {
    const owner = operator("char_180_amgoat", 2, [3, 1]);
    owner.state = modify(owner.state, owner.ref, 12, true).state;
    // The shipped skill and ordinary strike both use Attack.
    const binding = structuredClone(operators.char_180_amgoat);
    binding.clips.Ignition = { name: "Ignition", loop: false, speed: 1 };
    binding.animations.skills.skchr_amgoat_2.attack.body = "Ignition";
    const run = await watch(owner, { binding, duration: () => 1 });
    run.tick();
    check(run.clip(), "Ignition", false);
    run.until("ACTION_RELEASED");
    const [shot] = run.frame().projectiles;
    assert.equal(shot.launchSource.key, `unit:${run.ref.id}`);
    assert.equal(shot.launchSource.clip.name, "Ignition");
    for (let i = 0; i < 30; i++) {
        const ended = run.tick().find(event => event.type === "PROJECTILE_ENDED");
        const frame = run.frame();
        if (ended) {
            assert.equal(shot.key, `proj:${ended.projectile.id}`);
            assert.equal(frame.projectiles.length, 0);
            const impacts = frame.bursts.filter(burst => burst.source === "projectileHits");
            assert.deepEqual(impacts.map(burst => burst.key), [shot.kind]);
            return;
        }
        assert.deepEqual(frame.projectiles.map(projectile => projectile.key), [shot.key]);
    }
    assert.fail("Ignition projectile never ended");
});

test("Jessica's downward S3 distinguishes the shield bomb from her next shot", async () => {
    const host = deployOperator(jessica, resolveJessica({ ...profile, skillIndex: 2 }, tables), [1, 1]);
    const shield = cards.all(host.state, host.card.get(host.state).deployment).find(card => card.unitDefinition.id === tokenId);
    host.state = target(host.state, [1, 0]).state;
    const run = await watch(host);
    run.tick([{ type: "DEPLOY_UNIT", ref: shield.ref, tilePosition: [1, 0], direction: null }]);
    run.activate();
    run.until(actionStarted);
    check(run.clip(), "Skill_Down_3_Skill", false);
    run.until(attackStarted);
    check(run.clip(), "Skill_Down_3_Loop", false);
});

async function aimingLemuen() {
    const owner = operator("char_4193_lemuen", 2, null);
    owner.state = target(owner.state, [3, 1], { rank: { value: "ELITE" }, vitality: vitality(100000) }).state;
    const run = await watch(owner);
    run.activate();
    check(run.clip(), "Attack_Begin", false);
    while (run.until(attackStarted).payload.variant !== "AIM") {
        assert.ok(run.state.tick < 300, "Lemuen did not acquire the wanted target");
    }
    check(run.clip(), "Skill_2_Begin", false);
    run.to(run.state.tick + 35);
    check(run.clip(), "Skill_2_Idle", true);
    return run;
}

test("Lemuen can interrupt aim with STOP", async () => {
    const run = await aimingLemuen();
    const events = run.tick([{ type: "SKILL", ref: run.ref, operation: "STOP" }]);
    assert.ok(events.some(event => event.type === "ACTION_CANCELLED"));
    check(run.clip(), "Attack_Begin", false);
});

test("Lemuen's aim ends on release before the action finishes", async () => {
    const run = await aimingLemuen();
    run.until("ACTION_RELEASED");
    assert.ok(!run.state.events.some(event => event.type === "ACTION_FINISHED"));
    check(run.clip(), "Skill_2_End", false);
});

test("Lemuen restores aim on seek until the actual release", async () => {
    const run = await aimingLemuen();
    run.reset();
    check(run.clip(), "Skill_2_Idle", true);
    run.until("ACTION_RELEASED");
    check(run.clip(), "Skill_2_End", false);
    run.reset();
    check(run.clip(), "Idle", true);
});

test("Snow Hunter interrupts a real reload with the S2 opening", async () => {
    const run = await watch(operator("char_4211_snhunt", 2, [2, 1], 1));
    run.until(actionStarted);
    check(run.clip(), "Reload_Begin", false);
    run.state = target(run.state, [2, 1]).state;
    assert.ok(run.activate().some(event => event.type === "ACTION_CANCELLED"));
    check(run.clip(), "Skill_2_Begin", false);
});

test("Vigil chooses one clip per volley across a seek", async () => {
    const run = await watch(operator("char_427_vigil", 3));
    run.activate();
    for (const variant of ["A", "B", "C"]) {
        run.until(attackStarted);
        check(run.clip(), `Skill3_Attack_${variant}`, false);
        if (variant === "A") {
            run.to(15);
            run.reset();
        }
    }
});

test("Kazemaru changes both idle and strike after switching to the doll", async () => {
    const run = await watch(operator("char_4016_kazema", 2));
    run.tick();
    check(run.clip(), "Attack", false);
    run.state = damage(run.state, {
        source: null, target: run.ref, attackHit: null, parameters: parameters(100000, "TRUE"),
    }).state;
    run.until(attackStarted);
    check(run.clip(), "Attack_B", false);
    run.to(run.state.tick + 30);
    check(run.clip(), "Idle_B", true);
});

test("Yu uses the active stance after the cast and the active strike on target acquisition", async () => {
    const run = await watch(operator("char_2026_yu", 3, null));
    run.activate();
    check(run.clip(), "Skill_3_Begin", false);
    run.to(55);
    check(run.clip(), "Skill_3_Idle", true);
    run.state = target(run.state, [1.1, 1]).state;
    run.until(attackStarted);
    check(run.clip(), "Skill_3_Loop", false);
});

test("Tragodia's S3 performance keeps its phase across attacks and catch-up frames", async () => {
    const owner = operator("char_1042_phatm2", 3);
    const regular = await watch(owner);
    const batched = await watch(owner);
    for (const run of [regular, batched]) run.activate();
    check(regular.clip(), "Skill_3_Begin", false);
    regular.to(30);
    check(regular.clip(), "Skill_3_Loop", true, 0);
    let attacks = 0;
    for (let tick = 31; tick <= 99; tick++) {
        if (regular.tick().some(event => isContentEvent(event, attackStarted))) attacks++;
        check(regular.clip(), "Skill_3_Loop", true, (tick % 30) / 30);
    }
    assert.equal(attacks, 2);
    batched.to(99);
    assert.deepEqual(batched.clip(), regular.clip());
});

test("Hellagur sheathes only when his two-strike session ends", async () => {
    const run = await watch(operator("char_188_helage", 3, [2, 1], 2200));
    run.activate();
    check(run.clip(), "Skill_3_Begin", false);
    run.until("ACTION_RELEASED");
    check(run.clip(), "Skill_3_Loop", true);
    run.until("ACTION_FINISHED");
    const second = run.state.events.find(event => isContentEvent(event, attackStarted));
    assert.ok(second);
    check(run.clip(), "Skill_3_Loop", true, 1 / 30 / second.payload.timeFactor);
    run.until(attackSessionEnded);
    check(run.clip(), "Skill_3_End", false, 1 / 30 / second.payload.timeFactor);
});

test("Degenbrecher's S3 uses the startup, active cast and second stage in order", async () => {
    const run = await watch(operator("char_4116_blkkgt", 3));
    run.activate();
    check(run.clip(), "Skill_3_Begin", false);
    run.until("SKILL_ACTIVATED");
    check(run.clip(), "Skill_3_Loop", true);
    run.until(skillStageStarted, 120);
    check(run.clip(), "Skill_3_End", false);
});

test("Mudrock S2 automatically plays its spin", async () => {
    const owner = operator("char_311_mudrok", 2);
    owner.state = modify(owner.state, owner.ref, 100, true).state;
    const run = await watch(owner);
    run.until("SKILL_ACTIVATED");
    check(run.clip(), "Skill_1", false);
});

test("Mudrock wakes before the shelter deadline, including on seek, and attacks immediately", async () => {
    const run = await watch(operator("char_311_mudrok", 3));
    run.activate();
    check(run.clip(), "Skill_2_Begin", false);
    run.to(260);
    check(run.clip(), "Skill_2_Sleep", true);
    run.to(270);
    check(run.clip(), "Skill_2_Awake", false, 0);
    run.to(285);
    check(run.clip(), "Skill_2_Awake", false, 0.5);
    run.reset();
    check(run.clip(), "Skill_2_Awake", false, 0.5);
    run.to(300);
    check(run.clip(), "Skill_2_Idle", true, 0);
    run.reset();
    check(run.clip(), "Skill_2_Idle", true, 0);
    assert.ok(run.tick().some(event => isContentEvent(event, attackStarted)));
    check(run.clip(0), "Skill_2_Attack", false, 0);
});

test("Thorns the Lodestar S3 restarts the same clip and survives cancellation of the previous attack", async () => {
    const run = await watch(operator("char_1039_thorn2", 3), {
        binding: operators.char_1039_thorn2, duration: () => 1.5,
    });
    run.to(369);
    const attack = run.tick().find(event => isContentEvent(event, attackStarted)).payload;
    run.to(376);
    check(run.clip(), "Skill_3_Loop", false, 7 / 30 / attack.timeFactor);

    const events = run.tick([{ type: "SKILL", ref: run.ref, operation: "ACTIVATE" }]);
    const [activation, cancellation] = events.filter(event =>
        event.type === "SKILL_ACTIVATED" || event.type === "ACTION_CANCELLED");
    assert.equal(activation.type, "SKILL_ACTIVATED");
    assert.equal(cancellation.execution, attack.execution);
    check(run.clip(0), "Skill_3_Loop", false, 0);
    check(run.clip(), "Skill_3_Loop", false, 1 / 30);
    const release = run.until("ACTION_RELEASED");
    assert.notEqual(release.execution, attack.execution);
    check(run.clip(), "Skill_3_Loop", false, 0.7);
});

test("Jackie S2 begins at activation and restores the whole defensive stance on seek", async () => {
    const run = await watch(operator("char_347_jaksel", 2, null));
    const events = run.activate();
    assert.ok(events.some(event => event.type === "SKILL_ACTIVATED"));
    assert.ok(!events.some(event => isContentEvent(event, skillStartupStarted)));
    check(run.clip(0), "Skill_Start", false, 0);
    run.to(15);
    check(run.clip(), "Skill_Start", false, 0.5);
    check((await watch(run)).clip(), "Skill_Start", false, 0.5);
    run.to(36);
    check(run.clip(), "Skill_Idle", true, 0.2);
    run.reset();
    check(run.clip(), "Skill_Idle", true, 0.2);
    run.to(525);
    check(run.clip(), "Skill_End", false, 0.5);
});

test("Mantra S2 plays Begin only during startup, then holds the non-looping cast on seek", async () => {
    const run = await watch(operator("char_4204_mantra", 2));
    assert.ok(run.activate().some(event => isContentEvent(event, skillStartupStarted)));
    check(run.clip(), "Skill_2_Begin", false, 1 / 30);
    run.to(5);
    run.reset();
    check(run.clip(), "Skill_2_Begin", false, 5 / 30);
    run.to(8);
    check(run.clip(), "Skill_2_Begin", false, 8 / 30);
    const events = run.tick();
    const activation = events.findIndex(event => event.type === "SKILL_ACTIVATED");
    assert.ok(activation >= 0 && events.findIndex(event => isContentEvent(event, skillStartupEnded)) > activation);
    // Skill_2_Attack and the looping idle share the same Spine name.
    check(run.clip(0), "Skill_2_Loop", false, 0);
    run.to(8 + 90);
    check(run.clip(), "Skill_2_Loop", false, 1);
    run.reset();
    check(run.clip(), "Skill_2_Loop", false, 1);
});

test("Fartooth cancels the queued strike during the transition into her normal shot", async () => {
    const owner = operator("char_430_fartth", 2, null);
    const enemy = target(owner.state, [2, 1]);
    const run = await watch({ state: enemy.state, ref: owner.ref });
    run.to(2);
    check(run.clip(), "Attack_Begin", false);
    // S2 has no opening. Removing the target prevents a new shot from masking a stale one.
    run.state = remove(run.state, enemy.ref, { reason: "SCRIPT" });
    assert.ok(run.activate().some(event => event.type === "ACTION_CANCELLED"));
    check(run.clip(), "Idle", true);
    run.to(40);
    check(run.clip(), "Idle", true);
});

test("a same-tick skill finish leaves its instant cast visible", async () => {
    const binding = structuredClone(operators.char_264_f12yin);
    binding.animations.skills.skchr_f12yin_2 = { cast: [{ body: "Skill_2" }] };
    const run = await watch(operator("char_264_f12yin", 2, null), { binding, duration: () => 1 });
    const events = run.activate();
    assert.deepEqual(events.filter(event => event.type.startsWith("SKILL_")).map(event => event.type),
        ["SKILL_ACTIVATED", "SKILL_ENDED"]);
    check(run.clip(), "Skill_2_Loop", false, 1 / 30);
});

test("a late model joins an ongoing strike at its current phase without reviving stale strikes", async () => {
    const loading = Promise.withResolvers();
    const casting = await watch(operator("char_180_amgoat", 2, [3, 1]), loading.promise);
    casting.until("ACTION_RELEASED");
    loading.resolve({ binding: operators.char_180_amgoat, duration: () => 1 });
    await loading.promise;
    const [shot] = casting.frame().projectiles;
    assert.equal(shot.launchPose, "strike");
    assert.equal(shot.launchSource.clip.name, "Attack");

    for (const scenario of ["ongoing", "cancelled", "expired"]) {
        const pending = Promise.withResolvers();
        const run = await watch(operator("char_430_fartth", 3, [2, 2]), pending.promise);
        run.to(2);
        if (scenario === "cancelled") run.activate();
        run.to(scenario === "expired" ? 70 : 6);
        assert.equal(run.frame().units.find(unit => unit.key === `unit:${run.ref.id}`).clip, undefined);
        pending.resolve({ binding: operators.char_430_fartth, duration: () => 0.5 });
        await pending.promise;
        if (scenario === "ongoing") check(run.clip(), "Attack_Begin", false, 0.2);
        if (scenario === "cancelled") check(run.clip(), "Skill3_Begin", false, 4 / 30);
        if (scenario === "expired") check(run.clip(), "Idle", true);
    }
});
