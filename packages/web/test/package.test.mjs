import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const webRoot = path.resolve(import.meta.dirname, "..");
const coreRoot = path.resolve(webRoot, "../battle");
const workspaceRoot = path.resolve(webRoot, "../..");
const workspaceModules = path.join(workspaceRoot, "node_modules");
const localModules = path.join(webRoot, "node_modules");
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");

function readManifest(root) {
    return JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
}

function consumerPath(root, entry) {
    const target = path.resolve(root, entry);
    const relative = path.relative(root, target);
    assert.ok(relative && !path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..",
        `Unexpected consumer path: ${entry}`);
    return target;
}

// Use npm's actual pack file list, without rebuilding or contacting the registry.
// Copy into an isolated package rather than following a checkout symlink.
function installBuiltPackage(root, consumerModules) {
    const manifest = readManifest(root);
    const destination = consumerPath(consumerModules, manifest.name);
    mkdirSync(destination, { recursive: true });
    const packArgs = ["pack", "--workspaces=false", "--dry-run", "--ignore-scripts", "--json"];
    const npmPath = process.env.npm_execpath;
    const [packed] = JSON.parse(execFileSync(
        npmPath ? process.execPath : "npm",
        npmPath ? [npmPath, ...packArgs] : packArgs,
        { cwd: root, encoding: "utf8" },
    ));
    for (const { path: entry } of packed.files) {
        const target = consumerPath(destination, entry);
        mkdirSync(path.dirname(target), { recursive: true });
        cpSync(path.join(root, entry), target);
    }

    return manifest;
}

function resolveInstalledDependency(owner, name) {
    for (let directory = owner; ; directory = path.dirname(directory)) {
        const candidate = path.join(directory, "node_modules", name);
        if (existsSync(path.join(candidate, "package.json"))) {
            return candidate;
        }
        if (directory === workspaceRoot || directory === path.dirname(directory)) {
            throw new Error(`Missing installed runtime dependency: ${name}`);
        }
    }
}

// Materialize only declared dependency and required peer dependency closures
// from the existing installation. Preserve its nesting and never copy an
// owner's entire node_modules tree. This requires no registry access.
function installRuntimeDependencies(root, consumerModules, copied = new Set()) {
    const manifest = readManifest(root);
    const peers = Object.keys(manifest.peerDependencies ?? {}).filter(
        (name) => !manifest.peerDependenciesMeta?.[name]?.optional,
    );
    for (const name of new Set([...Object.keys(manifest.dependencies ?? {}), ...peers])) {
        const source = resolveInstalledDependency(root, name);
        if (copied.has(source)) {
            continue;
        }
        copied.add(source);
        const local = source.startsWith(localModules + path.sep);
        const relative = path.relative(local ? localModules : workspaceModules, source);
        const modules = local ? path.join(consumerModules, "arkbattle-web", "node_modules") : consumerModules;
        const destination = consumerPath(modules, relative);
        mkdirSync(path.dirname(destination), { recursive: true });
        cpSync(source, destination, {
            recursive: true,
            dereference: true,
            filter: (file) => path.basename(file) !== "node_modules",
        });
        installRuntimeDependencies(source, consumerModules, copied);
    }
}

function typecheck(consumer, source) {
    writeFileSync(path.join(consumer, "consumer.ts"), source);
    execFileSync(
        process.execPath,
        [tsc, "-p", "tsconfig.json", "--pretty", "false"],
        { cwd: consumer, stdio: "inherit" },
    );
}

function run(consumer, source) {
    writeFileSync(path.join(consumer, "consumer.mjs"), source);
    execFileSync(process.execPath, ["consumer.mjs"], { cwd: consumer, stdio: "inherit" });
}

test("standalone and integrated consumers resolve actual public package exports with strict declarations", () => {
    const consumer = mkdtempSync(path.join(os.tmpdir(), "arkbattle-web-package-"));
    const consumerModules = path.join(consumer, "node_modules");
    try {
        const web = installBuiltPackage(webRoot, consumerModules);
        assert.equal(web.dependencies?.three, undefined);
        assert.ok(web.peerDependencies.three);
        assert.equal(web.devDependencies.three, web.peerDependencies.three);
        assert.ok(web.dependencies["@types/three"]);
        assert.equal(web.devDependencies["@types/three"], undefined);
        assert.equal(web.dependencies.preact, undefined);
        assert.equal(web.devDependencies.preact, undefined);
        assert.equal(web.peerDependencies.preact, undefined);
        assert.equal(web.devDependencies["@preact/preset-vite"], undefined);
        assert.equal(web.peerDependenciesMeta.arkbattle.optional, true);

        installRuntimeDependencies(webRoot, consumerModules);
        assert.equal(existsSync(path.join(consumerModules, "arkbattle")), false);
        assert.equal(existsSync(path.join(consumerModules, "preact")), false);
        assert.equal(existsSync(path.join(consumerModules, "typescript")), false);
        // The optional Spine entry bundles the selected AUE source, rather
        // than requiring its private pnpm packages or a vendor checkout in
        // an external npm-based consumer.
        assert.equal(existsSync(path.join(consumerModules, "@aue")), false);
        assert.equal(existsSync(path.join(consumerModules, web.name, "vendor")), false);
        writeFileSync(path.join(consumer, "package.json"), JSON.stringify({ type: "module" }));
        writeFileSync(path.join(consumer, "tsconfig.json"), JSON.stringify({
            compilerOptions: {
                target: "ES2022",
                module: "NodeNext",
                moduleResolution: "NodeNext",
                strict: true,
                noEmit: true,
                exactOptionalPropertyTypes: true,
            },
            include: ["consumer.ts"],
        }));

        // External adapters use Three.js types directly through the Stage API.
        typecheck(consumer, `
            import { exportMedia } from "arkbattle-web/build/media";
            export const publish: (from: string, to: string) => Promise<void> = exportMedia;
            import { Group } from "three";
            import {
                BoardStage, EMPTY_OVERLAY, type BoardScene, type BoardSurface,
                type ClipSample, type UnitRenderer,
            } from "arkbattle-web";
            import { SpineUnitRenderer } from "arkbattle-web/spine";
            import { FxRenderer } from "arkbattle-web/fx";
            export function render(stage: BoardStage): void {
                const scene: BoardScene = {
                    revision: 1, tick: 1, alpha: 1, timeSeconds: 1 / 30,
                    map: { rows: 1, columns: 1, tiles: [], markers: [] },
                    units: [], projectiles: [], floatingEvents: [], overlay: EMPTY_OVERLAY,
                };
                stage.render(scene);
            }
            export function createStage(container: HTMLElement): BoardStage {
                const surface: BoardSurface = {
                    group: new Group(), sync() {}, surfaceHeightAt: () => 0,
                    tileTopHeight: () => 0, pickTile: () => null, dispose() {},
                };
                const unitRenderer: UnitRenderer = {
                    group: new Group(), pickUnit: () => null,
                    sync(units, height, dt, camera, scene) {
                        const clip: ClipSample | undefined = scene?.units[0]?.clip;
                    },
                    headHeightOffset: () => 1, dispose() {},
                };
                return new BoardStage({ container, surface, unitRenderer });
            }
            export function createSpineStage(container: HTMLElement): BoardStage {
                const unitRenderer: UnitRenderer = new SpineUnitRenderer({ resourceBaseUrl: "/user-assets/" });
                const effectRenderer = new FxRenderer({ resourceBaseUrl: "/fx/" });
                return new BoardStage({ container, unitRenderer, effectRenderer });
            }
        `);
        run(consumer, `
            import assert from "node:assert/strict";
            import * as stage from "arkbattle-web";
            import * as spine from "arkbattle-web/spine";
            import * as fx from "arkbattle-web/fx";
            import { exportMedia } from "arkbattle-web/build/media";
            assert.equal(typeof exportMedia, "function");
            assert.equal(typeof stage.BoardStage, "function");
            assert.equal(typeof new stage.BoardPresentation().frame, "function");
            assert.equal("BattleProjection" in stage, false);
            assert.equal("BattleRunner" in stage, false);
            assert.equal("BoardCamera" in stage, false);
            assert.equal("App" in stage, false);
            assert.equal("SpineUnitRenderer" in stage, false);
            assert.equal(typeof spine.SpineUnitRenderer.prototype.resolveAnimation, "function");
            assert.equal(typeof fx.FxRenderer, "function");
        `);

        // Only Integration consumers need Core, installed once by the caller.
        const core = installBuiltPackage(coreRoot, consumerModules);
        assert.equal(web.peerDependencies.arkbattle, core.version);
        assert.equal(existsSync(path.join(consumerModules, "preact")), false);
        typecheck(consumer, `
            import { BoardPresentation, EMPTY_OVERLAY, type BoardScene } from "arkbattle-web";
            import { BattleProjection, BattleRunner } from "arkbattle-web/integration";
            import type { SpineUnitRenderer } from "arkbattle-web/spine";
            import type { State } from "arkbattle/core/battle/index.js";
            export function compose(state: State, renderer?: SpineUnitRenderer): BoardScene {
                const runner = new BattleRunner(state);
                const presentation = new BoardPresentation();
                const projection = new BattleProjection(state, presentation, {
                    resolveLabel: id => id,
                    resolveSkillSlot: () => null,
                    resolveAnimation: (id, direction, slot) =>
                        renderer?.resolveAnimation(id, direction, slot),
                });
                projection.ingest(runner.stepOnce());
                return presentation.frame(1, EMPTY_OVERLAY);
            }
        `);
        run(consumer, `
            import assert from "node:assert/strict";
            import { BoardPresentation } from "arkbattle-web";
            import { BattleProjection, BattleRunner, projectMap } from "arkbattle-web/integration";
            import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
            import { initialize, initialUnit } from "arkbattle/core/battle/index.js";
            import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
            import { create as createTile } from "arkbattle/core/battlefield/map/tile.js";
            import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
            import { Hooks } from "arkbattle/core/hook.js";
            import { tick } from "arkbattle/core/unit/hook.js";
            import { normal } from "arkbattle/content/terrain/definition.js";
            import { normal as siteCondition } from "arkbattle/content/terrain/condition.js";

            let calls = 0;
            const map = createMap(1, 1, Tiles.empty().add(createTile({
                terrain: normal.create({}),
                initial: {
                    elevation: "LOWLAND", allowsBlocking: true, placement: "MELEE",
                    passability: "ALL", collision: null, siteCondition, walkCost: 1,
                },
            })), [], []);
            const state = initialize({
                moveMultiplier: 1, pushMultiplier: 1, rngState: 1, map,
                deployments: [{
                    id: "player", initialCards: [], initialEffects: [], initialUnits: [],
                    costCeiling: 99, dp: { initial: 10, min: 0, max: 99, recoveryInterval: 30 },
                    slot: { limit: 1 },
                }],
                lifePoints: { balance: 1, temporary: 0 }, initialEffects: [],
                initialUnits: [initialUnit({
                    definition: { id: "external-probe", hooks: Hooks.empty().set(tick, {
                        id: "external/probe", priority: 0,
                        invoke: (state) => { calls += 1; return { state, value: undefined }; },
                    }) },
                    position: [0, 0], hooks: Hooks.empty(), initial: {},
                })],
                schedule: { waves: [], branches: {} },
            });
            assert.equal(projectMap(state.battlefield.map).tiles[0].terrain, "NORMAL");
            const presentation = new BoardPresentation();
            const projection = new BattleProjection(state, presentation);
            const next = new BattleRunner(state).stepOnce();
            projection.ingest(next);
            const scene = presentation.frame(0.5);
            assert.equal(scene.tick, next.tick);
            assert.equal(scene.timeSeconds, (state.tick + 0.5) / TICKS_PER_SECOND);
            assert.equal(presentation.snapshot.tick, next.tick);
            assert.ok(scene.units.some(unit => unit.definitionId === "external-probe"));
            projection.reset(next);
            const reset = presentation.frame(0);
            assert.notEqual(reset.revision, scene.revision);
            assert.equal(reset.timeSeconds, next.tick / TICKS_PER_SECOND);
            assert.equal(calls, 1, "Integration must share module identity with the consumer's Core");
        `);
    } finally {
        rmSync(consumer, { recursive: true, force: true });
    }
});
