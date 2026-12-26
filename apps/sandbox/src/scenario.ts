import { content } from "virtual:arkbattle-content";
import { createField } from "arkbattle/content/level/create.js";
import type { Route } from "arkbattle/content/level/route.js";
import { initialize, initialUnit, type State as BattleState } from "arkbattle/core/battle/index.js";
import type { Definition as Schedule, Spawn } from "arkbattle/core/battle/schedule/index.js";
import * as rng from "arkbattle/core/common/rng.js";
import { includesMode } from "arkbattle/core/battlefield/map/navigation.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import { Hooks } from "arkbattle/core/hook.js";
import { World, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { sandboxData } from "virtual:sandbox-data";
import type { ContentPresentation } from "arkbattle-web/integration";
import { prepareBoss } from "./boss.js";
import { loadSandboxPresentation } from "./content-presentation.js";
import { playerId, type EnemyGroup, type SandboxMap, type Template } from "./data.js";
import type { OperatorSelection } from "./catalog.js";
import { catalog, loadOperator, type OperatorEntry } from "./operators.js";
import {
    compatible,
    enemies,
    expandRows,
    referenceRows,
    routesFor,
    routeSegments,
    type CustomWave,
    type WaveRow,
} from "./waves.js";

export interface SandboxScenarioOptions {
    readonly seed?: number;
    readonly bossId?: string | null;
    readonly allyId?: string | null;
    readonly mapId?: string | null;
    readonly templateId?: string | null;
    readonly groupId?: string | null;
    readonly squad?: readonly (string | OperatorSelection)[];
    readonly manual?: boolean;
    readonly custom?: CustomWave | null;
}

interface ScenarioPlan {
    readonly map: SandboxMap;
    readonly routes: readonly Route[];
    readonly rows: readonly WaveRow[];
    readonly squad: readonly OperatorEntry[];
    readonly battleSeed: number;
}

export interface PreviewPlan extends ScenarioPlan {
    readonly template: Template;
    readonly group: EnemyGroup;
}

export interface BattlePlan extends ScenarioPlan {
    readonly label: string;
    readonly bossEnemyId: string | null;
    readonly round: number;
    readonly additionalUnitIds: readonly string[];
    readonly entries: readonly Spawn[];
}

export interface SandboxScenario {
    readonly createInitialState: () => BattleState;
    readonly options: SandboxScenarioOptions & { readonly seed: number };
    readonly plan: BattlePlan;
    readonly presentation: ContentPresentation;
    readonly title: string;
    readonly subtitle: string;
    readonly resolveLabel: (definitionId: string) => string;
    readonly resolveSkillSlot: (definitionId: string, skillId: string) => number | null;
    readonly skillPreviewsByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
    readonly effectPreviewsByUnitDefId: ReadonlyMap<string, readonly TilePosition[]>;
}

export function randomSeed(): number {
    return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

export function randomSquad(seed: number): readonly OperatorSelection[] {
    return rng
        .shuffle(seed, catalog)
        .value.slice(0, sandboxData.deploymentLimit)
        .map((entry) => entry.initial);
}

function choose<T extends { readonly id: string; readonly weight: number }>(
    seed: number,
    choices: readonly T[],
    fixed: string | null | undefined,
): T {
    const [first, ...rest] =
        fixed == null ? choices : choices.filter((entry) => entry.id === fixed);
    if (!first) {
        throw new Error("没有兼容的地图、波次或敌群，请解除固定后重试");
    }
    return rng.weighted(seed, [
        [first, first.weight],
        ...rest.map((entry) => [entry, entry.weight] as const),
    ]).value;
}

function scenarioSeeds({ seed, mapId }: SandboxScenario["options"]) {
    content.assertVersion(sandboxData.contentVersion);
    // Separate streams keep pinning a result from shifting subsequent draws.
    const mapSeed = rng.int(seed, 2 ** 32);
    const templateSeed = rng.int(mapSeed.state, 2 ** 32);
    const groupSeed = rng.int(templateSeed.state, 2 ** 32);
    const rosterSeed = rng.int(groupSeed.state, 2 ** 32);
    const squadSeed = rng.int(rosterSeed.state, 2 ** 32);
    const map = choose(mapSeed.value, sandboxData.maps, mapId);
    return {
        map,
        battleSeed: rng.int(squadSeed.state, 2 ** 32).value,
        templateSeed: templateSeed.value,
        groupSeed: groupSeed.value,
        rosterSeed: rosterSeed.value,
    };
}

export function previewScenario(
    options: SandboxScenario["options"],
    squad: readonly OperatorEntry[],
): PreviewPlan {
    const { map, battleSeed, templateSeed, groupSeed, rosterSeed } = scenarioSeeds(options);
    const { custom } = options;
    const templateId = custom?.templateId ?? options.templateId;
    const groupId = custom?.groupId ?? options.groupId;
    const fixedGroup = sandboxData.groups.find((group) => group.id === groupId);
    const template = rng
        .shuffle(templateSeed, sandboxData.templates)
        .value.find(
            (candidate) =>
                (templateId == null || candidate.id === templateId) &&
                (!fixedGroup || compatible(candidate, fixedGroup)),
        );
    if (!template) {
        throw new Error("波次与固定敌群不兼容，请解除其中一项固定");
    }
    const groups = sandboxData.groups.filter((group) => compatible(template, group));
    const group = choose(groupSeed, groups, groupId);
    const routes = routesFor(template);
    const rows = custom?.rows ?? referenceRows(template, group, routes, rosterSeed);
    return {
        map,
        template,
        group,
        routes,
        rows,
        squad,
        battleSeed,
    };
}

export async function createSandboxScenario(
    options: SandboxScenarioOptions = {},
): Promise<SandboxScenario> {
    const seed = options.seed ?? randomSeed();
    const selected = options.squad ?? randomSquad(seed);
    const squad = await Promise.all(
        selected.map((selection) => {
            if (typeof selection !== "string") {
                return loadOperator(selection);
            }
            const match = catalog.find((item) => item.id === selection);
            if (!match) {
                throw new Error(`未知干员 ${selection}`);
            }
            return loadOperator(match.initial);
        }),
    );
    return configureScenario({ ...options, seed }, squad);
}

async function loadField(plan: PreviewPlan) {
    const prepared = await content.loadLevel(plan.map.id);
    return createField(prepared.level, prepared.sources);
}

type Field = ReturnType<typeof createField>;

function waveSchedule(entries: readonly Spawn[]): Schedule {
    return {
        waves: [
            {
                preDelayTicks: 0,
                postDelayTicks: 0,
                maxWaitingTicks: null,
                fragments: [{ preDelayTicks: 0, entries }],
            },
        ],
        branches: {},
    };
}

function stateFactory(plan: ScenarioPlan, schedule: Schedule, field: Field) {
    const player = field.deployments.find((account) => account.id === playerId);
    if (!player) {
        throw new Error(`缺少部署账户 ${playerId}`);
    }
    const deployments = field.deployments.map((account) =>
        account === player
            ? {
                  ...player,
                  initialCards: plan.squad.map((entry) => entry.card),
                  initialEffects: plan.squad.flatMap((entry) => entry.effects),
              }
            : account,
    );

    return () => {
        const battle = initialize({
            ...field,
            rngState: plan.battleSeed,
            deployments,
            schedule,
        });

        for (const index of new Set(plan.rows.map((row) => row.routeIndex))) {
            routeSegments(battle, plan.routes[index]!);
        }
        return battle;
    };
}

export async function previewBattle(plan: PreviewPlan): Promise<BattleState> {
    return stateFactory(plan, waveSchedule([]), await loadField(plan))();
}

export function presentationIds(
    plan: Pick<ScenarioPlan, "rows" | "squad">,
    initialUnits: Field["initialUnits"],
): Set<string> {
    const ids = new Set(plan.rows.map((row) => row.enemyId));
    for (const operator of plan.squad) {
        ids.add(operator.id);
        ids.add(operator.card.unitDefinition.id);
        for (const id of Object.keys(operator.extraLabels ?? {})) {
            ids.add(id);
        }
    }
    for (const unit of initialUnits) {
        ids.add(unit.definition.id);
    }
    return ids;
}

async function prepareWaves(preview: PreviewPlan, custom: boolean) {
    const [entries, field] = await Promise.all([
        expandRows(preview.rows, preview.routes),
        loadField(preview),
    ]);
    const plan: BattlePlan = {
        ...preview,
        label: custom ? "自定义出怪" : preview.group.label,
        bossEnemyId: null,
        round: preview.template.round,
        entries,
        additionalUnitIds: [],
    };
    return { field, plan, schedule: waveSchedule(entries) };
}

function supportTile(field: Field, paired: boolean): TilePosition {
    const { columns, rows, tiles } = field.map;
    const width = paired ? Math.floor(columns / 2) : columns;
    const center: TilePosition = [Math.floor(width / 2), Math.floor(rows / 2)];
    const candidates: TilePosition[] = [];
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < width; column++) {
            const tile: TilePosition = [column, row];
            const { state } = tiles.get(row * columns + column)!;
            if (
                state.placement !== "NONE" &&
                includesMode(state.passability, "WALK") &&
                !field.initialUnits.some((unit) => Vec2.equal(World.toTile(unit.position), tile))
            ) {
                candidates.push(tile);
            }
        }
    }
    const [tile] = candidates.sort(
        (a, b) => Vec2.distanceSquared(a, center) - Vec2.distanceSquared(b, center),
    );
    if (!tile) {
        throw new Error("我方场地没有可放置支援单位的空地");
    }

    return tile;
}

async function withSupport(field: Field, id: string, paired: boolean): Promise<Field> {
    const ally = sandboxData.allies.find((option) => option.id === id);
    if (!ally) {
        throw new Error(`未知友方支援 ${id}`);
    }

    const resolve = await content.loadEnemies([id]);
    const { definition } = resolve({ id, level: 0, overwrittenData: null });
    const position = supportTile(field, paired);
    const support = initialUnit({
        definition: { ...definition, ownership: {} },
        position,
        hooks: Hooks.empty(),
        initial: {
            facing: { direction: "RIGHT" },
            locomotion: { mode: ally.fly ? "FLY" : "WALK" },
            route: {
                plan: { startPosition: position, checkpoints: [], destination: null },
                offset: [0, 0],
            },
        },
    });

    return {
        ...field,
        deployments: field.deployments.map((account) =>
            account.id === playerId
                ? { ...account, initialUnits: [...account.initialUnits, support] }
                : account,
        ),
    };
}

export async function configureScenario(
    selection: SandboxScenario["options"],
    squad: readonly OperatorEntry[],
): Promise<SandboxScenario> {
    const options = { ...selection, squad: squad.map((entry) => entry.selection) };
    const {
        plan: base,
        field: arena,
        schedule,
    } = options.bossId
        ? await prepareBoss(options.bossId, scenarioSeeds(options), squad)
        : await prepareWaves(previewScenario(options, squad), !!options.custom);
    const field = options.allyId
        ? await withSupport(arena, options.allyId, !!options.bossId)
        : arena;
    const ids = presentationIds(base, field.initialUnits);
    if (options.allyId) {
        ids.add(options.allyId);
    }
    const additional = new Set(base.additionalUnitIds);
    for (const id of additional) {
        ids.add(id);
    }
    for (const id of ids) {
        for (const child of sandboxData.summons[id] ?? []) {
            if (ids.has(child)) {
                continue;
            }
            ids.add(child);
            additional.add(child);
        }
    }
    const plan = { ...base, additionalUnitIds: [...additional] };
    const presentation = await loadSandboxPresentation(ids);
    const labels: Record<string, string> = {
        ...Object.fromEntries(sandboxData.allies.map(({ id, label }) => [id, label])),
        enemy_9016_acstmr: "刺胄之弹",
        enemy_9027_acfnca: "冲击之械",
        trap_039_dstnta: "子代",
        trap_185_vtlntw: "黄金回响",
        trap_1105_accrate: "阻隔工事",
        trap_1106_achplat: "射击台",
    };
    const skillPreviewsByUnitDefId = new Map<string, readonly TilePosition[]>();
    const effectPreviewsByUnitDefId = new Map<string, readonly TilePosition[]>();
    const byId = new Map(squad.map((entry) => [entry.id, entry]));
    for (const entry of squad) {
        labels[entry.id] = entry.label;
        Object.assign(labels, entry.extraLabels);
        for (const [id, range] of entry.effectPreviews ?? []) {
            effectPreviewsByUnitDefId.set(id, range);
        }
        if (entry.skillPreview !== undefined) {
            skillPreviewsByUnitDefId.set(entry.id, entry.skillPreview);
        }
    }
    return {
        options,
        plan,
        presentation,
        title: "ArkBattle",
        subtitle: plan.map.label,
        createInitialState: stateFactory(plan, schedule, field),
        resolveLabel: (id) => labels[id] ?? enemies.get(id)?.label ?? id,
        resolveSkillSlot: (definitionId, skillId) => {
            const entry = byId.get(definitionId);
            return entry?.skillId === skillId ? entry.selection.skillIndex : null;
        },
        skillPreviewsByUnitDefId,
        effectPreviewsByUnitDefId,
    };
}
