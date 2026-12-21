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
    const scene = { units: [], overlay: { dragGhost: { tile } } };
    const placement = { id, tile, direction: "LEFT" };
    const ghost = { definition: first.plan.squad[0].card.unitDefinition, direction: "LEFT" };
    for (const drag of [null, ghost]) {
        const preview = previewScene(
            scene,
            battle,
            [placement],
            first.resolveLabel,
            drag,
            first.presentation,
        );
        assert.equal(preview.units.length, 1);
        assert.equal(preview.units[0].preview, drag ? "GHOST" : "PLAN");
        assert.equal(preview.units[0].bodyEffect, "body");
    }

    const platform = projection
        .snapshot(battle, first.resolveLabel)
        .units.find((unit) => unit.occupancySlot === "SUPPORT");
    assert.ok(platform);
    const revision = controller.animationRevision;
    controller.seek(0);
    assert.ok(controller.animationRevision > revision);
    controller.reset();
    assert.equal(controller.projection, projection);
    const bodyEffects = new Map([[platform.definitionId, "replacement"]]);
    const restarted = controller.animationRevision;
    controller.reset({ ...second, presentation: { ...second.presentation, bodyEffects } });
    assert.ok(controller.animationRevision > restarted);
    const current = controller.currentState();
    const { curr } = controller.getSnapshots(current, current);
    assert.equal(
        curr.units.find((unit) => unit.definitionId === platform.definitionId).bodyEffect,
        "replacement",
    );
    controller.reset(first);
    const restored = controller.currentState();
    assert.equal(
        controller
            .getSnapshots(restored, restored)
            .curr.units.find((unit) => unit.definitionId === platform.definitionId).bodyEffect,
        platform.bodyEffect,
    );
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
