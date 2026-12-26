import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSandbox, sandboxOptions } from "./sandbox-fixture.mjs";

test("presentation IDs include edited waves, preplaced units and future summons", async () => {
    const { presentationIds } = await loadSandbox("scenario.ts");
    const plan = {
        squad: [
            {
                id: "operator",
                card: { unitDefinition: { id: "operator" } },
                extraLabels: { token: "Summon" },
            },
        ],
        rows: [{ enemyId: "late" }, { enemyId: "late" }, { enemyId: "variant" }],
    };
    assert.deepEqual(
        presentationIds(plan, [{ definition: { id: "platform" } }]),
        new Set(["operator", "token", "late", "variant", "platform"]),
    );
});

test("scenarios share body assets and replace projections only on a scene change", async (t) => {
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const { previewScene } = await loadSandbox("preview.ts");
    const id = "char_208_melan";
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ [id]: "body" }));
    const options = { ...sandboxOptions, mapId: "m03", squad: [id] };
    const first = await createSandboxScenario(options);
    const second = await createSandboxScenario({ ...options, squad: ["char_311_mudrok"] });
    assert.equal(fetch.mock.callCount(), 1);
    assert.equal(fetch.mock.calls[0].arguments[0], "/unit-bodies.json");
    assert.equal(second.presentation.bodyEffects.get(id), "body");
    for (const key of ["alwaysShowHp", "spAsAmmo"]) {
        assert.ok(second.presentation[key].has("enemy_10088_hlsnip_2"));
    }

    const controller = new SandboxController(first, () => {});
    const projection = controller.projection;
    const battle = controller.currentState();
    const tile = [1, 1];
    const scene = controller.presentation.frame(1, {
        ...controller.buildOverlay(battle),
        dragGhost: { tile, label: first.resolveLabel(id), side: "ALLY", valid: true, worldPosition: null },
    });
    const cardRef = controller.readUiSnapshot().deck.find(card => card.unitDefId === id).ref;
    const placement = { id, cardRef, tile, direction: "LEFT" };
    const ghost = { definition: first.plan.squad[0].card.unitDefinition, direction: "LEFT", moving: placement };
    for (const drag of [null, ghost]) {
        const preview = previewScene(
            scene,
            battle,
            [placement],
            first.resolveLabel,
            drag,
            first.presentation,
        );
        assert.equal(preview.units.length, scene.units.length + 1);
        assert.equal(preview.units.at(-1).preview, drag ? "GHOST" : "PLAN");
        assert.equal(preview.units.at(-1).bodyEffect, "body");
        assert.equal(preview.units.at(-1).clip, undefined);
        assert.equal(preview.bursts, scene.bursts);
        assert.equal(preview.timeSeconds, scene.timeSeconds);
        assert.equal(preview.revision, scene.revision);
    }

    const platform = scene.units.find((unit) => unit.occupancySlot === "SUPPORT");
    assert.ok(platform);
    controller.seek(0);
    assert.notEqual(controller.presentation.frame(1).revision, scene.revision);
    controller.reset();
    assert.equal(controller.projection, projection);
    const bodyEffects = new Map([[platform.definitionId, "replacement"]]);
    const restarted = controller.presentation.frame(1);
    controller.reset({ ...second, presentation: { ...second.presentation, bodyEffects } });
    assert.notEqual(controller.projection, projection);
    const current = controller.presentation.frame(1);
    assert.notEqual(current.revision, restarted.revision);
    const body = (frame) => frame.units.find((unit) => unit.definitionId === platform.definitionId).bodyEffect;
    assert.equal(body(current), "replacement");
    controller.reset(first);
    assert.equal(body(controller.presentation.frame(1)), platform.bodyEffect);
});

test("an edited Cocoon wave loads the body of its future web before combat", async () => {
    const { createSandboxScenario, previewScenario } = await loadSandbox("scenario.ts");
    const { templateId, groupId } = sandboxOptions;
    const [ground] = previewScenario(sandboxOptions, []).rows;
    const rows = [{ ...ground, enemyId: "enemy_9035_acspider_2", count: 1, time: 0 }];
    const scenario = await createSandboxScenario({
        ...sandboxOptions, squad: [], custom: { templateId, groupId, rows },
    });
    assert.ok(scenario.plan.additionalUnitIds.includes("enemy_9036_acweb"));
    assert.ok(scenario.presentation.modules.get("enemy_9036_acweb").bodyEffect);
});

test("each backend can preload independently and the stage receives one scene per frame", async (t) => {
    const { SandboxController } = await loadSandbox("controller.ts");
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const id = "char_208_melan";
    const scenario = await createSandboxScenario({ ...sandboxOptions, mapId: "m03", squad: [id] });
    const controller = new SandboxController(scenario, () => {});
    const sample = t.mock.method(controller.presentation, "frame");
    let draw;
    globalThis.window = {
        requestAnimationFrame(callback) { draw = callback; return 1; },
        cancelAnimationFrame() { draw = undefined; },
    };
    t.after(() => { delete globalThis.window; });

    for (const spine of [true, false]) {
        for (const fx of [true, false]) {
            const models = t.mock.fn(async () => {});
            const effects = t.mock.fn(async () => {});
            const resolveAnimation = t.mock.fn(() => undefined);
            const stage = { render: t.mock.fn(), dispose: t.mock.fn() };
            const detach = controller.attachStage(stage, {
                ...(spine && { unitRenderer: { preload: models, resolveAnimation } }),
                ...(fx && { effectRenderer: { preload: effects, resolveEffects: () => undefined } }),
            });
            assert.equal(controller.isPreloading(), spine || fx);
            await controller.loading;
            assert.equal(controller.isPreloading(), false);
            assert.equal(models.mock.callCount(), Number(spine));
            assert.equal(effects.mock.callCount(), Number(fx));
            assert.equal(sample.mock.callCount(), 0);
            draw(performance.now());
            assert.equal(sample.mock.callCount(), 1);
            const scene = stage.render.mock.calls[0].arguments[0];
            assert.equal(scene, sample.mock.calls[0].result);
            const support = scene.units.find((unit) => unit.occupancySlot === "SUPPORT");
            assert.ok(support);
            if (spine) {
                const [units] = models.mock.calls[0].arguments;
                assert.ok(units.some((unit) => unit.definitionId === support.definitionId));
                assert.ok(units.some((unit) => unit.definitionId === id));
                assert.ok(resolveAnimation.mock.calls.some((call) => call.arguments[0] === support.definitionId));
            }
            if (fx) {
                const [request] = effects.mock.calls[0].arguments;
                assert.ok(request.unitIds.includes(support.definitionId));
                assert.ok(request.unitIds.includes(id));
                assert.equal(request.equippedSkills.get(id), scenario.plan.squad[0].skillId);
                assert.deepEqual(new Set(request.terrains), new Set(scene.map.tiles.map((tile) => tile.terrain)));
            }
            detach();
            assert.equal(draw, undefined);
            assert.equal(stage.dispose.mock.callCount(), 1);
            sample.mock.resetCalls();
        }
    }
});

test("edited waves preload only the selected enemy's offspring", async () => {
    const { createSandboxScenario, previewScenario } = await loadSandbox("scenario.ts");
    const { templateId, groupId } = sandboxOptions;
    const [ground] = previewScenario(sandboxOptions, []).rows;
    for (const [enemyId, expected] of [
        ["enemy_1162_magmot", ["enemy_1161_tidmag"]],
        ["enemy_1437_dsfull", ["enemy_1434_dsshel", "enemy_1436_dsdivi", "enemy_1433_dsbasi"]],
        ["enemy_1437_dsfull_2", ["enemy_1434_dsshel", "enemy_1436_dsdivi_2", "enemy_1433_dsbasi_2"]],
    ]) {
        const rows = [{ ...ground, enemyId, count: 1, time: 0 }];
        const { plan } = await createSandboxScenario({
            ...sandboxOptions, squad: [], custom: { templateId, groupId, rows },
        });
        assert.deepEqual(plan.additionalUnitIds.toSorted(), expected.toSorted(), enemyId);
    }
});

test("preset waves and bosses preload derived enemies and explicit devices", async () => {
    const { createSandboxScenario } = await loadSandbox("scenario.ts");
    const wave = await createSandboxScenario({
        ...sandboxOptions, squad: [], templateId: null, groupId: "enemy_1437_dsfull_2",
    });
    assert.ok(wave.plan.rows.some(({ enemyId }) => enemyId === "enemy_1436_dsdivi_2"));
    assert.deepEqual(wave.plan.additionalUnitIds, ["enemy_1434_dsshel"]);
    const boss = await createSandboxScenario({ ...sandboxOptions, squad: [], bossId: "boss_6" });
    assert.ok(boss.plan.additionalUnitIds.includes("trap_185_vtlntw"));
});
