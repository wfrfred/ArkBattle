import { content } from "virtual:arkbattle-content";
import { sandboxData } from "virtual:sandbox-data";
import { createActivationResolver } from "arkbattle/content/level/activation.js";
import { createField } from "arkbattle/content/level/create.js";
import { parseRouteDefinition } from "arkbattle/content/level/route.js";
import { compileSpawnSchedule } from "arkbattle/content/level/schedule.js";
import type { Spawn } from "arkbattle/core/battle/schedule/index.js";
import { denseArray } from "arkbattle/data/json.js";
import { pairedBoss, pairBranch, startPair } from "./boss-pair.js";
import type { OperatorEntry } from "./operators.js";
import type { BattlePlan } from "./scenario.js";

export async function prepareBoss(
    id: string,
    { map, battleSeed }: Pick<BattlePlan, "map" | "battleSeed">,
    squad: readonly OperatorEntry[],
) {
    const stage = sandboxData.bosses.find((entry) => entry.id === id);
    if (!stage) {
        throw new Error(`未接入的双人首领战 ${id}`);
    }
    const { rows, branches, additionalUnitIds } = stage;
    const [arena, { level, sources }, resolveEnemy] = await Promise.all([
        content.loadLevel(map.bossMapId),
        content.loadLevel(id),
        content.loadEnemies(rows.map((row) => row.enemyId)),
    ]);
    const paired = branches.includes(pairBranch);
    const main = denseArray(level.routes, "boss routes");
    const extra = paired ? denseArray(level.extraRoutes, "boss extra routes") : [];
    const bossRoutes = new Set(
        rows.filter((row) => row.enemyId === stage.enemyId).map((row) => row.routeIndex),
    );
    const routes = new Map(
        [...main, ...extra].map((raw, index) => [
            raw,
            parseRouteDefinition(raw, bossRoutes.has(index) ? "MOVE" : "EXIT"),
        ]),
    );
    const actions = rows
        .filter((row) => row.routeIndex < main.length)
        .map((row) => ({ waveIndex: 0, fragmentIndex: 0, actionIndex: row.id }));
    const { schedule, rngState } = compileSpawnSchedule(
        level,
        { actions, branches },
        (reference) => {
            const enemy = resolveEnemy(reference);
            return paired && reference.id === stage.enemyId
                ? { ...enemy, definition: pairedBoss(enemy.definition, stage.maxHp) }
                : enemy;
        },
        battleSeed,
        (raw) => routes.get(raw)!,
        createActivationResolver(level, sources.tables),
    );
    const entries = [
        ...schedule.waves[0]!.fragments[0]!.entries,
        ...(schedule.branches[pairBranch]?.phases[0]?.entries ?? []),
    ].filter((entry): entry is Spawn => "definition" in entry);
    const plan: BattlePlan = {
        map: { ...map, notes: [...map.notes, ...stage.notes] },
        label: stage.label,
        bossEnemyId: stage.enemyId,
        round: stage.round,
        squad,
        rows,
        routes: [...routes.values()],
        entries,
        additionalUnitIds,
        battleSeed: rngState,
    };
    const field = createField({ ...arena.level, options: level.options }, arena.sources);
    return { field, plan, schedule: paired ? startPair(schedule) : schedule };
}
