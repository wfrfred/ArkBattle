import { content } from "virtual:arkbattle-content";
import { createField } from "arkbattle/content/level/create.js";
import type { Route } from "arkbattle/content/level/route.js";
import { initialize, type State as BattleState } from "arkbattle/core/battle/index.js";
import type { Spawn } from "arkbattle/core/battle/schedule/index.js";
import * as rng from "arkbattle/core/common/rng.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { sandboxData } from "virtual:sandbox-data";
import type { ContentPresentation, SpineSkillSlotResolver } from "arkbattle-web/integration";
import { loadSandboxPresentation } from "./content-presentation.js";
import type { EnemyGroup, SandboxMap, Template } from "./data.js";
import type { OperatorSelection } from "./catalog.js";
import { catalog, loadOperator, type OperatorEntry } from "./operators.js";
import {
    compatible,
    enemies,
    expandRows,
    referenceRows,
    routesFor,
    routePoints,
    type CustomWave,
    type WaveRow,
} from "./waves.js";

export interface SandboxScenarioOptions {
    readonly seed?: number;
    readonly mapId?: string | null;
    readonly templateId?: string | null;
    readonly groupId?: string | null;
    readonly squad?: readonly (string | OperatorSelection)[];
    readonly manual?: boolean;
    readonly custom?: CustomWave | null;
}

export interface PreviewPlan {
    readonly map: SandboxMap;
    readonly template: Template;
    readonly group: EnemyGroup;
    readonly routes: readonly Route[];
    readonly rows: readonly WaveRow[];
    readonly squad: readonly OperatorEntry[];
    readonly battleSeed: number;
}

export interface BattlePlan extends PreviewPlan {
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
    readonly resolveSpineSkillSlot?: SpineSkillSlotResolver;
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

export function previewScenario(
    options: SandboxScenario["options"],
    squad: readonly OperatorEntry[],
): PreviewPlan {
    content.assertVersion(sandboxData.contentVersion);
    const { seed, custom } = options;
    const templateId = custom?.templateId ?? options.templateId;
    const groupId = custom?.groupId ?? options.groupId;
    // Separate streams keep pinning a result from shifting subsequent draws.
    const mapSeed = rng.int(seed, 2 ** 32);
    const templateSeed = rng.int(mapSeed.state, 2 ** 32);
    const groupSeed = rng.int(templateSeed.state, 2 ** 32);
    const rosterSeed = rng.int(groupSeed.state, 2 ** 32);
    const squadSeed = rng.int(rosterSeed.state, 2 ** 32);
    const map = choose(mapSeed.value, sandboxData.maps, options.mapId);
    const fixedGroup = sandboxData.groups.find((group) => group.id === groupId);
    const template = rng
        .shuffle(templateSeed.value, sandboxData.templates)
        .value.find(
            (candidate) =>
                (templateId == null || candidate.id === templateId) &&
                (!fixedGroup || compatible(candidate, fixedGroup)),
        );
    if (!template) {
        throw new Error("波次与固定敌群不兼容，请解除其中一项固定");
    }
    const groups = sandboxData.groups.filter((group) => compatible(template, group));
    const group = choose(groupSeed.value, groups, groupId);
    const routes = routesFor(template);
    const rows = custom?.rows ?? referenceRows(template, group, routes, rosterSeed.value);
    return {
        map,
        template,
        group,
        routes,
        rows,
        squad,
        battleSeed: rng.int(squadSeed.state, 2 ** 32).value,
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

function stateFactory(plan: PreviewPlan, entries: readonly Spawn[], field: Field) {
    return () => {
        const battle = initialize({
            ...field,
            rngState: plan.battleSeed,
            initialCards: plan.squad.map((entry) => entry.card),
            initialEffects: [
                ...field.initialEffects,
                ...plan.squad.flatMap((entry) => entry.effects),
            ],
            schedule: {
                waves: [
                    {
                        preDelayTicks: 0,
                        postDelayTicks: 0,
                        maxWaitingTicks: null,
                        fragments: [{ preDelayTicks: 0, entries }],
                    },
                ],
                branches: {},
            },
        });

        for (const index of new Set(plan.rows.map((row) => row.routeIndex))) {
            routePoints(battle, plan.routes[index]!);
        }
        return battle;
    };
}

export async function previewBattle(plan: PreviewPlan): Promise<BattleState> {
    return stateFactory(plan, [], await loadField(plan))();
}

export function presentationIds(
    plan: PreviewPlan,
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

async function prepareField(plan: PreviewPlan) {
    const field = await loadField(plan);
    const presentation = await loadSandboxPresentation(presentationIds(plan, field.initialUnits));
    return { field, presentation };
}

export async function configureScenario(
    selection: SandboxScenario["options"],
    squad: readonly OperatorEntry[],
): Promise<SandboxScenario> {
    const options = { ...selection, squad: squad.map((entry) => entry.selection) };
    const preview = previewScenario(options, squad);
    const [entries, { field, presentation }] = await Promise.all([
        expandRows(preview.rows, preview.routes),
        prepareField(preview),
    ]);
    const plan = { ...preview, entries };
    const labels: Record<string, string> = {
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
        createInitialState: stateFactory(plan, entries, field),
        resolveLabel: (id) => labels[id] ?? enemies.get(id)?.label ?? id,
        resolveSpineSkillSlot: (definitionId, skillId) => {
            const entry = byId.get(definitionId);
            return entry?.skillId === skillId ? entry.selection.skillIndex : null;
        },
        skillPreviewsByUnitDefId,
        effectPreviewsByUnitDefId,
    };
}
