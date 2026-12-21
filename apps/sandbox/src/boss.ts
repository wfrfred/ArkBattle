import { content } from "virtual:arkbattle-content";
import { sandboxData } from "virtual:sandbox-data";
import { createActivationResolver } from "arkbattle/content/level/activation.js";
import { createField } from "arkbattle/content/level/create.js";
import { parseRouteDefinition } from "arkbattle/content/level/route.js";
import { compileSpawnSchedule } from "arkbattle/content/level/schedule.js";
import { targetApplied } from "arkbattle/core/battle/resource/hp/damage/index.js";
import type { Spawn, UnitDefinition } from "arkbattle/core/battle/schedule/index.js";
import { isUndead } from "arkbattle/core/effects/protection/index.js";
import { remove } from "arkbattle/core/unit/index.js";
import { denseArray } from "arkbattle/data/json.js";
import { pairedBoss, pairBranch, startPair } from "./boss-pair.js";
import type { OperatorEntry } from "./operators.js";
import type { BattlePlan } from "./scenario.js";

function singleBoss(definition: UnitDefinition): UnitDefinition {
    // Local training confirms defeat at the boss's last protected hit point.
    const hooks = definition.hooks.set(targetApplied, {
        id: "sandbox/boss-defeat",
        priority: 0,
        invoke(battle, { request }) {
            const target = request.target;
            const owner = target.get(battle);
            if (
                owner?.lifecycle === "ACTIVE" &&
                owner.vitality.health.hp === 1 &&
                isUndead(battle, target)
            ) {
                battle = remove(battle, target, { reason: "DEATH", killer: null });
            }
            return { state: battle, value: undefined };
        },
    });
    return { ...definition, hooks };
}

export async function prepareBoss(
    id: string,
    { map, battleSeed }: Pick<BattlePlan, "map" | "battleSeed">,
    squad: readonly OperatorEntry[],
) {
    const stage = sandboxData.bosses.find((entry) => entry.id === id);
    if (!stage) {
        throw new Error(`未接入的双人首领战 ${id}`);
    }
    const { rows, branches, branchEnemyIds, devices } = stage;
    const [arena, { level, sources }, resolveEnemy] = await Promise.all([
        content.loadLevel(map.bossMapId),
        content.loadLevel(id),
        content.loadEnemies([...rows.map((row) => row.enemyId), ...branchEnemyIds]),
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
            if (reference.id !== stage.enemyId) {
                return enemy;
            }
            const definition = paired
                ? pairedBoss(enemy.definition, stage.maxHp)
                : singleBoss(enemy.definition);
            return { ...enemy, definition };
        },
        battleSeed,
        (raw) => routes.get(raw) ?? parseRouteDefinition(raw),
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
        additionalUnitIds: [...branchEnemyIds, ...devices],
        battleSeed: rngState,
    };
    const field = createField({ ...arena.level, options: level.options }, arena.sources);
    return { field, plan, schedule: paired ? startPair(schedule) : schedule };
}
