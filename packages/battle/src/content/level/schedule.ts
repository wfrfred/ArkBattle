import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../core/common/assert.js";
import * as rng from "../../core/common/rng.js";
import type {
    Branch,
    BranchPhase,
    Definition,
    Entry,
    Operation,
    Spawn,
    Wait,
} from "../../core/battle/schedule/index.js";
import {
    boolean,
    denseArray,
    nonemptyString,
    record,
    string,
    type JsonObject,
} from "../../data/json.js";
import type { EnemyReference, EnemyResolver } from "../enemies/resolver.js";
import { parseRouteDefinition, type Route } from "./route.js";
import { secondsToTicks } from "../../core/tick.js";

export interface ActionSelection {
    readonly waveIndex: number;
    readonly fragmentIndex: number;
    readonly actionIndex: number;
}

export interface Selection {
    readonly actions: readonly ActionSelection[];
    readonly branches: readonly string[];
}

type RouteResolver = (raw: unknown) => Route;

export interface Compilation {
    readonly schedule: Definition;
    readonly rngState: rng.Seed;
    readonly omittedActions: readonly string[];
    readonly inactiveBranches: readonly string[];
}

interface Action {
    readonly actionIndex: number;
    readonly key: string;
    readonly count: number;
    readonly preDelay: number;
    readonly interval: number;
    readonly randomSpawnGroupKey: string | null;
    readonly randomSpawnGroupPackKey: string | null;
    readonly weight: number;
}

interface SpawnAction extends Action {
    readonly type: "SPAWN";
    readonly routeIndex: number;
    readonly managedByScheduler: boolean;
    readonly notCountInTotal: boolean;
    readonly isUnharmfulAndAlwaysCountAsKilled: boolean;
    readonly dontBlockWave: boolean;
    readonly forceBlockWaveInBranch: boolean;
}

type ScheduledAction = SpawnAction | (Action & { readonly type: "ACTIVATE_PREDEFINED" });

export type ActivationResolver = (alias: string) => Operation["execute"];

interface Resolvers {
    readonly enemy: EnemyResolver;
    readonly route: RouteResolver;
    readonly activation: ActivationResolver | undefined;
}

function actionPath(selection: ActionSelection): string {
    return `waves[${selection.waveIndex}].fragments[${selection.fragmentIndex}].actions[${selection.actionIndex}]`;
}

function hasAction(waves: readonly unknown[], selection: ActionSelection): boolean {
    const wave = waves[selection.waveIndex];
    if (wave === undefined) {
        return false;
    }

    const wavePath = `waves[${selection.waveIndex}]`;
    const fragment = denseArray(record(wave, wavePath).fragments, `${wavePath}.fragments`)[
        selection.fragmentIndex
    ];
    if (fragment === undefined) {
        return false;
    }

    const fragmentPath = `${wavePath}.fragments[${selection.fragmentIndex}]`;

    return (
        denseArray(record(fragment, fragmentPath).actions, `${fragmentPath}.actions`)[
            selection.actionIndex
        ] !== undefined
    );
}

function nonnegative(value: unknown, name: string): number {
    assertNonnegativeNumber(value, name);

    return value;
}

function randomKey(value: unknown, name: string): string | null {
    return value == null || value === "" ? null : string(value, name);
}

function parseAction(value: unknown, name: string, actionIndex: number): ScheduledAction {
    const action = record(value, name);
    if (action.actionType !== "SPAWN" && action.actionType !== "ACTIVATE_PREDEFINED") {
        throw new RangeError(`${name} has unsupported actionType ${String(action.actionType)}`);
    }
    if (
        action.hiddenGroup !== null ||
        action.randomType !== "ALWAYS" ||
        action.refreshType !== "ALWAYS"
    ) {
        throw new RangeError(
            `${name}: spawn schedules do not support hidden groups or non-ALWAYS random policies`,
        );
    }

    if ((action.isValid !== undefined && action.isValid !== true) || action.extraMeta != null) {
        throw new RangeError(
            `${name}: spawn schedules do not support invalid actions or action extraMeta`,
        );
    }

    assertPositiveSafeInteger(action.count, `${name}.count`);
    const common = {
        actionIndex,
        key: nonemptyString(action.key, `${name}.key`),
        count: action.count,
        preDelay: nonnegative(action.preDelay, `${name}.preDelay`),
        interval: nonnegative(action.interval, `${name}.interval`),
        randomSpawnGroupKey: randomKey(action.randomSpawnGroupKey, `${name}.randomSpawnGroupKey`),
        randomSpawnGroupPackKey: randomKey(
            action.randomSpawnGroupPackKey,
            `${name}.randomSpawnGroupPackKey`,
        ),
        weight: nonnegative(action.weight, `${name}.weight`),
    };
    if (action.actionType === "ACTIVATE_PREDEFINED") {
        return { ...common, type: action.actionType };
    }

    assertNonnegativeSafeInteger(action.routeIndex, `${name}.routeIndex`);

    return {
        ...common,
        type: action.actionType,
        routeIndex: action.routeIndex,
        managedByScheduler: boolean(action.managedByScheduler, `${name}.managedByScheduler`),
        notCountInTotal:
            action.notCountInTotal === undefined
                ? false
                : boolean(action.notCountInTotal, `${name}.notCountInTotal`),
        isUnharmfulAndAlwaysCountAsKilled: boolean(
            action.isUnharmfulAndAlwaysCountAsKilled,
            `${name}.isUnharmfulAndAlwaysCountAsKilled`,
        ),
        dontBlockWave: boolean(action.dontBlockWave, `${name}.dontBlockWave`),
        forceBlockWaveInBranch: boolean(
            action.forceBlockWaveInBranch,
            `${name}.forceBlockWaveInBranch`,
        ),
    };
}

function enemyReference(level: JsonObject, id: string): EnemyReference {
    const entries = denseArray(level.enemyDbRefs, "level.enemyDbRefs");
    const matches = entries.filter(
        (value) => value !== null && typeof value === "object" && "id" in value && value.id === id,
    );
    if (matches.length === 0) {
        throw new RangeError(`spawn references missing enemy ${id}`);
    }
    if (matches.length > 1) {
        throw new RangeError(`level.enemyDbRefs has duplicate enemy ${id}`);
    }

    return parseEnemyReference(record(matches[0], `enemy reference ${id}`));
}

export function parseEnemyReference(reference: JsonObject): EnemyReference {
    const id = nonemptyString(reference.id, "enemy reference id");
    if (reference.useDb !== true) {
        throw new TypeError(`enemy reference ${id}.useDb=false is not supported`);
    }

    assertNonnegativeSafeInteger(reference.level, `enemy reference ${id}.level`);

    return {
        id,
        level: reference.level,
        overwrittenData:
            reference.overwrittenData === null
                ? null
                : record(reference.overwrittenData, `enemy reference ${id}.overwrittenData`),
    };
}

function resolveActionSpawn(
    level: JsonObject,
    action: SpawnAction,
    route: Route,
    fromBranch: boolean,
    resolveEnemy: EnemyResolver,
): Omit<Spawn, "atTick"> {
    const content = resolveEnemy(enemyReference(level, action.key));
    assertNonnegativeSafeInteger(content.lifePointLoss, "enemy life point loss");

    // Custom or legacy resolvers may still supply this unsupported birth policy.
    if ("delayToBornTicks" in content && content.delayToBornTicks !== 0) {
        throw new RangeError("spawn schedules require synchronous enemy births");
    }

    const notCountInTotal = action.notCountInTotal || content.notCountInTotal;

    return {
        definition: content.definition,
        plan: route.plan,
        mode: route.mode,
        offset: route.spawnOffset,
        randomRange: route.spawnRandomRange,
        order: action.actionIndex,
        wait: wait(action, fromBranch, notCountInTotal),
        statistics: statistics(action, fromBranch, notCountInTotal),
        lifePointLoss: action.isUnharmfulAndAlwaysCountAsKilled ? 0 : content.lifePointLoss,
    };
}

function wait(action: SpawnAction, fromBranch: boolean, notCountInTotal: boolean): Wait {
    if (notCountInTotal || !action.managedByScheduler) {
        return "NONE";
    }
    if (action.dontBlockWave || (fromBranch && !action.forceBlockWaveInBranch)) {
        return "FINAL";
    }

    return "WAVE";
}

function statistics(
    action: SpawnAction,
    fromBranch: boolean,
    notCountInTotal: boolean,
): Spawn["statistics"] {
    if (fromBranch || notCountInTotal) {
        return null;
    }

    return action.isUnharmfulAndAlwaysCountAsKilled ? "ALWAYS_KILLED" : "NORMAL";
}

function compileAction(
    level: JsonObject,
    action: ScheduledAction,
    preDelay: number,
    fromBranch: boolean,
    resolve: Resolvers,
): readonly Entry[] {
    let entry: Omit<Spawn, "atTick"> | Omit<Operation, "atTick">;
    if (action.type === "ACTIVATE_PREDEFINED") {
        if (!resolve.activation) {
            throw new RangeError(`missing predefined activation resolver for ${action.key}`);
        }

        entry = { order: action.actionIndex, execute: resolve.activation(action.key) };
    } else {
        const routeKey = fromBranch ? "extraRoutes" : "routes";
        const rawRoute = denseArray(level[routeKey], `level.${routeKey}`)[action.routeIndex];
        if (rawRoute === undefined) {
            throw new RangeError(`spawn references missing route ${action.routeIndex}`);
        }

        entry = resolveActionSpawn(
            level,
            action,
            resolve.route(rawRoute),
            fromBranch,
            resolve.enemy,
        );
    }

    const preDelayTicks = secondsToTicks(preDelay);

    return Array.from({ length: action.count }, (_, index) => ({
        ...entry,
        atTick:
            secondsToTicks(preDelay + action.preDelay + index * action.interval) - preDelayTicks,
    }));
}

function compileBranchEntries(
    level: JsonObject,
    actions: readonly ScheduledAction[],
    preDelay: number,
    resolve: Resolvers,
): BranchPhase["entries"] {
    const entries: BranchPhase["entries"][number][] = [];
    const groups = new Map<string, { weight: number; entries: readonly Entry[] }[]>();
    const packs = new Map<string, { group: string | null; entries: Entry[] }>();

    for (const action of actions) {
        const { randomSpawnGroupKey: group, randomSpawnGroupPackKey: packKey } = action;
        const compiled = compileAction(level, action, preDelay, true, resolve);
        let candidate = compiled;
        if (packKey !== null) {
            const pack = packs.get(packKey) ?? { group: null, entries: [] };
            if (group !== null && pack.group !== null && pack.group !== group) {
                throw new RangeError(`branch spawn pack ${packKey} spans multiple random groups`);
            }

            pack.group ??= group;
            pack.entries.push(...compiled);
            packs.set(packKey, pack);
            candidate = pack.entries;
        }

        if (group === null) {
            if (packKey === null) {
                entries.push(...compiled);
            }

            continue;
        }

        let options = groups.get(group);
        if (options === undefined) {
            options = [];
            groups.set(group, options);
            entries.push({ options });
        }

        options.push({ weight: action.weight, entries: candidate });
    }

    for (const options of groups.values()) {
        if (!options.some((option) => option.weight > 0)) {
            throw new RangeError("random spawn groups require a positive total weight");
        }
    }

    return entries;
}

function selectActions(
    actions: readonly ScheduledAction[],
    seed: rng.Seed,
): rng.Result<readonly ScheduledAction[]> {
    const groups = new Map<string, ScheduledAction[]>();

    for (const action of actions) {
        if (action.randomSpawnGroupKey !== null) {
            const group = groups.get(action.randomSpawnGroupKey) ?? [];
            group.push(action);
            groups.set(action.randomSpawnGroupKey, group);
        }
    }

    const excluded = new Set<ScheduledAction>();
    const excludedPacks = new Set<string>();

    for (const group of groups.values()) {
        const [first, ...rest] = group;
        const choice = rng.weighted(seed, [
            [first!, first!.weight],
            ...rest.map((action) => [action, action.weight] as const),
        ]);
        seed = choice.state;

        for (const action of group) {
            if (action === choice.value) {
                continue;
            }

            excluded.add(action);

            if (action.randomSpawnGroupPackKey !== null) {
                excludedPacks.add(action.randomSpawnGroupPackKey);
            }
        }
    }

    return {
        state: seed,
        value: actions.filter(
            (action) =>
                !excluded.has(action) &&
                (action.randomSpawnGroupPackKey === null ||
                    !excludedPacks.has(action.randomSpawnGroupPackKey)),
        ),
    };
}

export function compileSpawnSchedule(
    level: JsonObject,
    selection: Selection,
    resolveEnemy: EnemyResolver,
    rngState: rng.Seed,
    resolveRoute: RouteResolver = parseRouteDefinition,
    resolveActivation?: ActivationResolver,
): Compilation {
    const resolve = { enemy: resolveEnemy, route: resolveRoute, activation: resolveActivation };
    const waveRecords = denseArray(level.waves, "level.waves");
    const branchRecords = level.branches === null ? {} : record(level.branches, "level.branches");
    const selected = new Set<string>();

    for (const item of selection.actions) {
        for (const index of [item.waveIndex, item.fragmentIndex, item.actionIndex]) {
            assertNonnegativeSafeInteger(index, "action selection indices");
        }

        const path = actionPath(item);
        if (selected.has(path) || !hasAction(waveRecords, item)) {
            throw new RangeError(`action selection requires unique existing actions: ${path}`);
        }

        selected.add(path);
    }

    const selectedBranches = new Set<string>();

    for (const id of selection.branches) {
        nonemptyString(id, "branch name");

        if (selectedBranches.has(id) || !Object.hasOwn(branchRecords, id)) {
            throw new RangeError(`branch selection requires a unique existing branch: ${id}`);
        }

        selectedBranches.add(id);
    }

    rngState = rng.normalizeSeed(rngState);
    const omittedActions: string[] = [];
    const waves = waveRecords.map((value, waveIndex) => {
        const path = `waves[${waveIndex}]`;
        const wave = record(value, path);
        if (wave.advancedWaveTag !== null) {
            throw new RangeError("advanced wave triggers require a content rule");
        }

        const maxTimeWaitingForNextWave = wave.maxTimeWaitingForNextWave;

        return {
            preDelayTicks: secondsToTicks(nonnegative(wave.preDelay, `${path}.preDelay`)),
            postDelayTicks: secondsToTicks(nonnegative(wave.postDelay, `${path}.postDelay`)),
            maxWaitingTicks:
                maxTimeWaitingForNextWave === -1
                    ? null
                    : secondsToTicks(
                          nonnegative(
                              maxTimeWaitingForNextWave,
                              `${path}.maxTimeWaitingForNextWave`,
                          ),
                      ),
            fragments: denseArray(wave.fragments, `${path}.fragments`).map(
                (value, fragmentIndex) => {
                    const path = `waves[${waveIndex}].fragments[${fragmentIndex}]`;
                    const fragment = record(value, path);
                    const preDelay = nonnegative(fragment.preDelay, `${path}.preDelay`);
                    const selectedActions: ScheduledAction[] = [];

                    for (const [actionIndex, action] of denseArray(
                        fragment.actions,
                        `${path}.actions`,
                    ).entries()) {
                        const path = actionPath({ waveIndex, fragmentIndex, actionIndex });
                        if (selected.has(path)) {
                            selectedActions.push(parseAction(action, path, actionIndex));
                        } else {
                            omittedActions.push(path);
                        }
                    }

                    const preDelayTicks = secondsToTicks(preDelay);
                    const choice = selectActions(selectedActions, rngState);
                    rngState = choice.state;

                    return {
                        preDelayTicks,
                        entries: choice.value.flatMap((action) =>
                            compileAction(level, action, preDelay, false, resolve),
                        ),
                    };
                },
            ),
        };
    });

    const branches: [string, Branch][] = [...selectedBranches].map((id) => {
        const path = `branches.${id}`;
        const branch = record(branchRecords[id], path);

        return [
            id,
            {
                phases: denseArray(branch.phases, `${path}.phases`).map((value, phaseIndex) => {
                    const path = `branches.${id}.phases[${phaseIndex}]`;
                    const phase = record(value, path);
                    const preDelay = nonnegative(phase.preDelay, `${path}.preDelay`);
                    const actions = denseArray(phase.actions, `${path}.actions`).map(
                        (action, index) => parseAction(action, `${path}.actions[${index}]`, index),
                    );

                    return {
                        preDelayTicks: secondsToTicks(preDelay),
                        entries: compileBranchEntries(level, actions, preDelay, resolve),
                    };
                }),
            },
        ];
    });

    return {
        schedule: { waves, branches: Object.fromEntries(branches) },
        rngState,
        omittedActions,
        inactiveBranches: Object.keys(branchRecords).filter((id) => !selectedBranches.has(id)),
    };
}
